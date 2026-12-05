#!/usr/bin/env python3
import json, struct, sys
from pathlib import Path
import numpy as np
import trimesh
from manifold3d import Mesh, Manifold

ROOT=Path(__file__).resolve().parents[1]
STL=ROOT/'stl'
FILES=['center-finder-90deg-scribing-gauge.stl','corner-template-r10-r15.stl','corner-template-r20-r25.stl','corner-template-r30-r35.stl','corner-template-r40-r45.stl','storage-tray-dovetail.stl']

def read_stl(path):
    b=path.read_bytes(); assert len(b)>=84
    n=struct.unpack_from('<I',b,80)[0]; assert len(b)==84+50*n
    verts=[]; faces=[]; attrs=[]
    for i in range(n):
        o=84+50*i
        vals=struct.unpack_from('<12fH',b,o)
        assert all(np.isfinite(vals[:12])); attrs.append(vals[12])
        base=len(verts); verts.extend([vals[3:6],vals[6:9],vals[9:12]]); faces.append((base,base+1,base+2))
    return np.array(verts,float),np.array(faces,np.int32),attrs

def topology(v,f):
    canon={}; verts=[]
    def key(p): return tuple(np.round(p,5))
    def mapv(p):
        k=key(p)
        if k not in canon: canon[k]=len(verts); verts.append(np.array(p))
        return canon[k]
    ff=np.array([[mapv(v[i]) for i in tri] for tri in f],dtype=np.int32)
    edges={}; directed={}; adj=[set() for _ in range(len(ff))]; deg=dup=0; seen=set()
    for ti,tri in enumerate(ff):
        if len(set(map(int,tri)))<3: deg+=1
        sk=tuple(sorted(map(int,tri)))
        if sk in seen: dup+=1
        seen.add(sk)
        for a,b in ((tri[0],tri[1]),(tri[1],tri[2]),(tri[2],tri[0])):
            a=int(a); b=int(b); ek=(min(a,b),max(a,b)); edges[ek]=edges.get(ek,0)+1; dk=(a,b); directed[dk]=directed.get(dk,0)+1
    for ti,tri in enumerate(ff):
      for a,b in ((tri[0],tri[1]),(tri[1],tri[2]),(tri[2],tri[0])):
        ek=(min(int(a),int(b)),max(int(a),int(b)))
    bad=[e for e,c in edges.items() if c!=2]
    wind=sum(1 for a,b in edges if directed.get((a,b),0)!=directed.get((b,a),0))
    # shell connectivity through shared vertices is enough for these generated single solids after exact merging
    parent=list(range(len(ff)))
    def find(x):
      while parent[x]!=x: parent[x]=parent[parent[x]]; x=parent[x]
      return x
    def union(a,b):
      a=find(a); b=find(b)
      if a!=b: parent[b]=a
    owners={}
    for ti,tri in enumerate(ff):
      for x in tri:
        x=int(x)
        if x in owners: union(ti,owners[x])
        else: owners[x]=ti
    shells=len({find(i) for i in range(len(ff))})
    volume=sum(np.dot(vv[0],np.cross(vv[1],vv[2]))/6 for vv in np.array(verts)[ff])
    vv=np.array(verts); down=0.0; over45=0.0; bed=vv[:,2].min()
    for tri in ff:
      a,b,c=vv[tri]; n=np.cross(b-a,c-a); ln=np.linalg.norm(n)
      if not ln: continue
      unit=n/ln; area=ln/2; centroid_z=float((a[2]+b[2]+c[2])/3.0)
      if max(a[2],b[2],c[2])-min(a[2],b[2],c[2])<1e-6 and unit[2]<-.999999 and a[2]>bed+1e-6: down+=area
      if unit[2] < 0.0 and centroid_z > 0.25:
        angle=np.degrees(np.arctan2(-unit[2],np.hypot(unit[0],unit[1])))
        if angle > 45.0: over45+=area
    return {'triangles':len(ff),'shells':shells,'badEdges':len(bad),'windingErrors':wind,'degenerate':deg,'duplicates':dup,'volume':float(volume),'downHorizontalArea':float(down),'over45Area':float(over45),'bboxMin':vv.min(0).tolist(),'bboxMax':vv.max(0).tolist(),'mesh':trimesh.Trimesh(vv,ff,process=False)}

def main():
    out={'files':{},'checks':[]}
    meshes={}
    for name in FILES:
        v,f,a=read_stl(STL/name); assert all(x==0 for x in a)
        t=topology(v,f); mesh=t.pop('mesh'); meshes[name]=mesh
        try:
            imported = Manifold(mesh=Mesh(vert_properties=np.ascontiguousarray(mesh.vertices, dtype=np.float32), tri_verts=np.ascontiguousarray(mesh.faces, dtype=np.uint32)))
            manifold_import = str(imported.status()) == 'Error.NoError'
        except Exception:
            manifold_import = False
        t['manifoldImport'] = bool(manifold_import)
        ok=t['shells']==1 and t['badEdges']==0 and t['windingErrors']==0 and t['degenerate']==0 and t['duplicates']==0 and t['volume']>0 and t['downHorizontalArea']==0 and t['over45Area']==0 and mesh.is_watertight and mesh.is_winding_consistent and manifold_import
        out['files'][name]={k:v for k,v in t.items() if k!='mesh'}; out['checks'].append({'name':name+' single clean shell and zero horizontal underside or over-45 area','pass':bool(ok)})
    tray=meshes['storage-tray-dovetail.stl']; templ=meshes['corner-template-r40-r45.stl'].copy()
    templ.apply_translation((7.75,4.75,6.0))
    inter=trimesh.boolean.intersection([tray,templ],engine='manifold')
    seated=0.0 if inter is None or inter.is_empty else float(inter.volume)
    low=trimesh.boolean.intersection([tray,templ.copy().apply_translation((0,0,-1))],engine='manifold')
    control=0.0 if low is None or low.is_empty else float(low.volume)
    out['assembly']={'seatedIntersectionMm3':seated,'loweredPositiveControlMm3':control}
    out['checks'].append({'name':'largest template seats with zero tray interference','pass':seated<1e-6})
    out['checks'].append({'name':'lowered template positive interference control','pass':control>100})
    out['passed']=sum(1 for c in out['checks'] if c['pass']); out['failed']=sum(1 for c in out['checks'] if not c['pass'])
    print(json.dumps(out,sort_keys=True))
    return 1 if out['failed'] else 0
if __name__=='__main__': sys.exit(main())
