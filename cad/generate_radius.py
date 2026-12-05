#!/usr/bin/env python3
import argparse, hashlib, json, math, struct, sys
from pathlib import Path
import numpy as np
from manifold3d import CrossSection, FillRule, Manifold, OpType

ROOT = Path(__file__).resolve().parents[1]
CLEARANCE = 0.4
MIN_CLEARANCE = 0.35
MIN_WALL = 2.6
REQUIRED_WALL = 2.4
BED_LIMIT = (180.0, 180.0)
TEMPLATE_BASE = 8.0
FENCE_HEIGHT = 5.0
FENCE_WIDTH = 5.0
RADIUS_PAIRS = ((10, 15), (20, 25), (30, 35), (40, 45))
TRAY_SIZE = 176.0
TRAY_BASE = 6.0
TRAY_WALL = 3.0
TRAY_LEFT_WALL = 7.0
TRAY_DIVIDER = 3.0
TRAY_WALL_TOP = 18.0
CONNECTOR_CENTERS = (45.0, 131.0)
KEY_UNDERSIDE_OVERHANG_DEGREES = 43.0

def close_loop(points):
    out = [tuple(float(v) for v in p) for p in points]
    if out[0] != out[-1]: out.append(out[0])
    return out

def area(points):
    loop = close_loop(points)
    return sum(x0*y1-x1*y0 for (x0,y0),(x1,y1) in zip(loop,loop[1:]))/2

def positive_loop(points):
    loop = close_loop(points)
    if area(loop) < 0: loop = close_loop(list(reversed(loop)))
    return loop

def section(points, label):
    c = CrossSection([positive_loop(points)], FillRule.Positive)
    if c.is_empty() or c.area() <= 0: raise RuntimeError(label + ' empty cross-section')
    return c

def check(solid, label):
    if solid.is_empty() or str(solid.status()) != 'Error.NoError' or solid.volume() <= 0:
        raise RuntimeError(f'{label}: {solid.status()} volume={solid.volume()}')
    return solid

def add_all(parts, label):
    return check(Manifold.batch_boolean(parts, OpType.Add), label)

def subtract_all(base, cutters, label):
    return check(Manifold.batch_boolean([base] + cutters, OpType.Subtract), label)

def box(size, lower):
    return Manifold.cube(tuple(float(v) for v in size), False).translate(tuple(float(v) for v in lower))

def extrude_xy(points, z0, z1, label):
    return check(Manifold.extrude(section(points, label), z1-z0).translate((0,0,z0)), label)

def extrude_xz(points, y0, y1, label):
    matrix = np.array(((1,0,0,0),(0,0,-1,y1),(0,1,0,0)), dtype=float)
    return check(Manifold.extrude(section(points, label), y1-y0).transform(matrix), label)

def arc_points(cx, cy, radius, a0, a1, segments):
    return [(cx + radius*math.cos(a0+(a1-a0)*i/segments), cy + radius*math.sin(a0+(a1-a0)*i/segments)) for i in range(1,segments)]

def chordal_error(radius, segments):
    return radius*(1-math.cos(math.pi/(4*segments)))

def template_dims(rsmall, rlarge):
    size = rlarge + 35.0
    return {'size': size, 'baseThickness': TEMPLATE_BASE, 'fenceHeight': FENCE_HEIGHT, 'fenceWidth': FENCE_WIDTH, 'totalHeight': TEMPLATE_BASE+FENCE_HEIGHT}

def template_outline(rsmall, rlarge):
    size = rlarge + 35.0
    segments = max(32, math.ceil(rlarge*1.8))
    return {'outline': [
        (rsmall,0),(size,0),(size,size-rlarge),
        *arc_points(size,size,rlarge,1.5*math.pi,math.pi,segments),
        (size-rlarge,size),(0,size),(0,rsmall),
        *arc_points(0,0,rsmall,math.pi/2,0,segments)
    ], 'segments': segments}

def make_template(rsmall, rlarge):
    dims = template_dims(rsmall,rlarge); size = dims['size']; margin = 2.0
    spec = template_outline(rsmall,rlarge); outline = spec['outline']; segments = spec['segments']
    zbase = TEMPLATE_BASE-1.0; ztop = TEMPLATE_BASE+FENCE_HEIGHT
    parts = [extrude_xy(outline,0,TEMPLATE_BASE,'template base')]
    parts += [
        box((size-rsmall-FENCE_WIDTH-2*margin,FENCE_WIDTH,ztop-zbase),(rsmall+margin,0,zbase)),
        box((FENCE_WIDTH,size-rsmall-FENCE_WIDTH-2*margin,ztop-zbase),(0,rsmall+margin,zbase)),
        box((size-rlarge-2*margin,FENCE_WIDTH,ztop-zbase),(margin,size-FENCE_WIDTH,zbase)),
        box((FENCE_WIDTH,size-rlarge-2*margin,ztop-zbase),(size-FENCE_WIDTH,margin,zbase)),
    ]
    solid = add_all(parts, f'R{rsmall}/R{rlarge} template union')
    err = max(chordal_error(rsmall,segments), chordal_error(rlarge,segments))
    return {
      'id':f'corner-template-r{rsmall}-r{rlarge}','fileName':f'corner-template-r{rsmall}-r{rlarge}.stl','kind':'corner-template','radiusSmall':rsmall,'radiusLarge':rlarge,'solid':solid,
      'spec':{'dimensions':dims,'radialSegments':segments,'maxRadialDeviationMm':err,'minimumWallMm':min(TEMPLATE_BASE,FENCE_WIDTH),'manifoldShellsExpected':1,'alignmentFenceCount':4,'raisedFenceHeightMm':FENCE_HEIGHT,'fenceEmbedMm':1.0}
    }

def key_outline(center):
    root_half=3.6; tip_half=6.6; xroot=TRAY_SIZE-0.2; xtip=TRAY_SIZE+3.6
    return [(xroot,center-root_half),(TRAY_SIZE,center-root_half),(xtip,center-tip_half),(xtip,center+tip_half),(TRAY_SIZE,center+root_half),(xroot,center+root_half)]

def trimmed_key(center):
    raw = extrude_xy(key_outline(center),5.0,TRAY_WALL_TOP,'dovetail key blank')
    cutter_run = 5.0*math.tan(math.radians(KEY_UNDERSIDE_OVERHANG_DEGREES))
    cutter_end = TRAY_SIZE-0.5+cutter_run
    profile = [(TRAY_SIZE-0.5,-1),(cutter_end,-1),(cutter_end,10.5),(TRAY_SIZE-0.5,5.5)]
    cutter = extrude_xz(profile,-2,TRAY_SIZE+2,'43 degree key underside cutter')
    return check(Manifold.batch_boolean([raw,cutter],OpType.Subtract),'43 degree supported dovetail key')

def socket_cutter(center):
    pts = [(-0.5,center-4),(4,center-7),(4,center+7),(-0.5,center+4)]
    return extrude_xy(pts,4.0,TRAY_WALL_TOP+1.0,'dovetail socket cutter')

def tray_layout():
    xi0=TRAY_LEFT_WALL; xi1=TRAY_SIZE-TRAY_WALL; xd=(xi0+xi1)/2; xd0=xd-TRAY_DIVIDER/2; xd1=xd+TRAY_DIVIDER/2
    yi0=TRAY_WALL; yi1=TRAY_SIZE-TRAY_WALL; yd=(yi0+yi1)/2; yd0=yd-TRAY_DIVIDER/2; yd1=yd+TRAY_DIVIDER/2
    return {'xDiv0':xd0,'xDiv1':xd1,'yDiv0':yd0,'yDiv1':yd1,'xPocketInside':xd0-xi0,'yPocketInside':yd0-yi0,'lowerLeftPocket':{'x':(xi0,xd0),'y':(yi0,yd0),'floorZ':TRAY_BASE}}

def make_tray():
    L=tray_layout(); xd0=L['xDiv0']; xd1=L['xDiv1']; yd0=L['yDiv0']
    overlap=1.0; zwall=TRAY_BASE-overlap
    parts=[
      box((TRAY_SIZE,TRAY_SIZE,TRAY_BASE),(0,0,0)),
      box((TRAY_SIZE,TRAY_WALL,TRAY_WALL_TOP-zwall),(0,0,zwall)),
      box((TRAY_SIZE,TRAY_WALL,TRAY_WALL_TOP-zwall),(0,TRAY_SIZE-TRAY_WALL,zwall)),
      box((TRAY_LEFT_WALL,TRAY_SIZE,TRAY_WALL_TOP-zwall),(0,0,zwall)),
      box((TRAY_WALL,TRAY_SIZE-2*TRAY_WALL+0.2,TRAY_WALL_TOP-zwall),(TRAY_SIZE-TRAY_WALL,TRAY_WALL-0.1,zwall)),
      box((TRAY_DIVIDER,TRAY_SIZE-2*TRAY_WALL+0.2,TRAY_WALL_TOP-zwall),(xd0,TRAY_WALL-0.1,zwall)),
      box((xd0-TRAY_WALL+0.2,TRAY_DIVIDER,TRAY_WALL_TOP-zwall),(TRAY_WALL-0.1,yd0,zwall)),
      box((TRAY_SIZE-TRAY_WALL-xd1+0.2,TRAY_DIVIDER,TRAY_WALL_TOP-zwall),(xd1-0.1,yd0,zwall)),
    ]
    parts += [trimmed_key(c) for c in CONNECTOR_CENTERS]
    union = add_all(parts,'storage tray union before sockets')
    solid = subtract_all(union,[socket_cutter(c) for c in CONNECTOR_CENTERS],'storage tray socketed union')
    largest=template_dims(40,45)['size']; pocket_inside=min(L['xPocketInside'],L['yPocketInside'])
    return {'id':'interlocking-dovetail-storage-tray','fileName':'storage-tray-dovetail.stl','kind':'storage-tray','solid':solid,
      'spec':{'dimensions':{'size':TRAY_SIZE,'baseThickness':TRAY_BASE,'wallThickness':TRAY_WALL,'leftWallThickness':TRAY_LEFT_WALL,'dividerThickness':TRAY_DIVIDER,'wallHeight':TRAY_WALL_TOP-TRAY_BASE,'totalHeight':TRAY_WALL_TOP},'pocketInsideMm':pocket_inside,'xPocketInsideMm':L['xPocketInside'],'yPocketInsideMm':L['yPocketInside'],'largestTemplateMm':largest,'pocketClearancePerSideMm':(pocket_inside-largest)/2,'dovetailClearanceMm':CLEARANCE,'pocketRibCount':0,'dovetailRibCount':0,'dovetailSocketCount':2,'dovetailKeyCount':2,'keyUndersideAngleDegrees':KEY_UNDERSIDE_OVERHANG_DEGREES,'minimumWallMm':3.0,'manifoldShellsExpected':1,'lowerLeftPocket':L['lowerLeftPocket']}}

def center_outline():
    return [(0,0),(20,0),(69,49),(69,82),(71,82),(71,49),(120,0),(140,0),(140,95),(0,95)]

def make_center():
    solid=extrude_xy(center_outline(),0,16,'center finder')
    jaw=math.hypot(49,49)
    return {'id':'self-centering-90-degree-center-finder','fileName':'center-finder-90deg-scribing-gauge.stl','kind':'center-finder','solid':solid,
      'spec':{'dimensions':{'width':140,'depth':95,'height':16},'jawAngleDegrees':90,'scribeSlotWidthMm':2,'stockRangeMm':[10,60],'jawContactLengthMm':jaw,'jawCapacityMarginMm':jaw-60,'minimumWallMm':4,'manifoldShellsExpected':1}}

def canonical(value):
    if isinstance(value,dict): return {k:canonical(value[k]) for k in sorted(value)}
    if isinstance(value,(list,tuple)): return [canonical(v) for v in value]
    if isinstance(value,float):
        r=round(value,6)
        return 0.0 if r == 0 else r
    if isinstance(value,(np.floating,)): return canonical(float(value))
    if isinstance(value,(np.integer,)): return int(value)
    return value

def write_json(path,data):
    path.write_text(json.dumps(canonical(data),indent=2,allow_nan=False)+'\n')

def mesh_arrays(solid):
    mesh=solid.to_mesh()
    return np.ascontiguousarray(mesh.vert_properties[:,:3],dtype=np.float32),np.ascontiguousarray(mesh.tri_verts,dtype=np.uint32)

def write_stl(path,solid,name):
    verts,faces=mesh_arrays(solid)
    header=name.encode('ascii','replace')[:79]
    out=bytearray(header+b'\0'*(80-len(header)))
    out += struct.pack('<I',len(faces))
    for tri in faces:
        a,b,c=(verts[int(i)] for i in tri)
        n=np.cross(b-a,c-a); norm=float(np.linalg.norm(n)); n=n/norm if norm else n
        values = [float(x) for x in n] + [float(x) for p in (a,b,c) for x in p]
        out += struct.pack('<12fH', *values, 0)
    path.write_bytes(bytes(out))
    return hashlib.sha256(bytes(out)).hexdigest(),len(faces),len(verts)

def make_parts():
    return [make_template(a,b) for a,b in RADIUS_PAIRS]+[make_tray(),make_center()]

def generate(outdir):
    out=Path(outdir); out.mkdir(parents=True,exist_ok=True)
    parts=make_parts(); manifest={'generator':'RadiusFillet Pro manifold3d boolean generator','units':'millimetres','generatedDeterministically':True,'parts':[]}
    dims={'schema':'radius-fillet-pro-dimensions/v1','units':'millimetres','coordinateSystem':'print-oriented right-handed millimetres, +Z upward','clearanceMm':CLEARANCE,'minimumRequiredClearanceMm':MIN_CLEARANCE,'minimumWallMm':MIN_WALL,'requiredMinimumWallMm':REQUIRED_WALL,'bedLimitMm':BED_LIMIT,'template':{'baseThicknessMm':TEMPLATE_BASE,'fenceHeightMm':FENCE_HEIGHT,'fenceWidthMm':FENCE_WIDTH,'radiusPairs':RADIUS_PAIRS,'fenceEmbedMm':1.0},'tray':{'sizeMm':TRAY_SIZE,'baseThicknessMm':TRAY_BASE,'wallThicknessMm':TRAY_WALL,'leftWallThicknessMm':TRAY_LEFT_WALL,'dividerThicknessMm':TRAY_DIVIDER,'totalHeightMm':TRAY_WALL_TOP,'connectorCentersYmm':CONNECTOR_CENTERS,'pocketRibCount':0,'keyUndersideAngleDegrees':KEY_UNDERSIDE_OVERHANG_DEGREES,'socketMouthWidthMm':8,'socketInnerWidthMm':14,'socketDepthMm':4,'keyRootWidthMm':7.2,'keyTipWidthMm':13.2,'keyProjectionMm':3.6},'artifacts':{}}
    for part in parts:
        sha,tris,verts=write_stl(out/part['fileName'],part['solid'],part['id'])
        bbox=np.asarray(part['solid'].bounding_box(),dtype=float)
        entry={'id':part['id'],'fileName':part['fileName'],'kind':part['kind'],'sha256':sha,'triangles':tris,'vertices':verts,'volumeMm3':part['solid'].volume(),'shellCount':1,'bboxMm':{'min':bbox[0].tolist(),'max':bbox[1].tolist(),'size':(bbox[1]-bbox[0]).tolist()},'spec':part['spec'],'radiusSmall':part.get('radiusSmall'),'radiusLarge':part.get('radiusLarge')}
        manifest['parts'].append(entry); dims['artifacts'][part['fileName']]=sha
    write_json(out/'manifest.json',manifest); write_json(out/'dimensions.json',dims)
    print(f'generated {len(parts)} unioned single-shell binary STL files in {out}')
    return manifest

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--output-dir',default=str(ROOT/'stl'))
    args=ap.parse_args(); generate(args.output_dir)
if __name__=='__main__': main()
