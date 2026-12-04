// RadiusFillet Pro — parametric OpenSCAD reference model
// Units: millimetres. No external libraries are required.

$fn = 96;

/* [Template pair] */
radius_small = 40;
radius_large = 45;
base_thickness = 8;
fence_height = 5;
fence_width = 5;
template_margin = 35;

/* [Storage tray] */
tray_size = 176;
tray_base = 6;
tray_wall = 3;
tray_wall_height = 12;

/* [Center finder] */
gauge_width = 140;
gauge_depth = 95;
gauge_height = 16;

/* [Assembly visibility] */
show_template = true;
show_tray = false;
show_center_finder = false;

function template_size(r2) = r2 + template_margin;
function arc_pts(cx, cy, r, a0, a1, n) =
  [for (i = [1:n - 1]) [cx + r * cos(a0 + (a1 - a0) * i / n), cy + r * sin(a0 + (a1 - a0) * i / n)]];

function template_outline(r1, r2, s, n = 72) = concat(
  [[r1, 0], [s, 0], [s, s - r2]],
  arc_pts(s, s, r2, 270, 180, n),
  [[s - r2, s], [0, s], [0, r1]],
  arc_pts(0, 0, r1, 90, 0, n)
);

module corner_template(r1 = radius_small, r2 = radius_large) {
  s = template_size(r2);
  z0 = base_thickness;
  z1 = base_thickness + fence_height;
  margin = 2;
  union() {
    linear_extrude(height = base_thickness, convexity = 4)
      polygon(template_outline(r1, r2, s));

    // Raised dual-reference rails for the lower-left radius.
    translate([r1 + margin, 0, z0 - 0.4]) cube([s - r1 - fence_width - 2 * margin, fence_width, fence_height + 0.4]);
    translate([0, r1 + margin, z0 - 0.4]) cube([fence_width, s - r1 - fence_width - 2 * margin, fence_height + 0.4]);

    // Raised dual-reference rails for the upper-right radius.
    translate([margin, s - fence_width, z0 - 0.4]) cube([s - r2 - 2 * margin, fence_width, fence_height + 0.4]);
    translate([s - fence_width, margin, z0 - 0.4]) cube([fence_width, s - r2 - 2 * margin, fence_height + 0.4]);

    // Recessed-looking labels are represented as shallow embossed rectangles so the model stays zero-hardware.
    translate([s * 0.38, s * 0.42, z0]) cube([12, 2, 1.2]);
    translate([s * 0.38, s * 0.48, z0]) cube([16, 2, 1.2]);
  }
}

module dovetail_rib(xcenter, y0, length, z0, height = 3.5, root_width = 5, crown_width = 8) {
  // Trapezoidal rib: 0.4 mm clearance is left to the matching negative profile in assembly use.
  translate([0, y0 + length, 0])
    rotate([90, 0, 0])
      linear_extrude(height = length)
        polygon([
          [xcenter - root_width / 2, z0],
          [xcenter + root_width / 2, z0],
          [xcenter + crown_width / 2, z0 + height],
          [xcenter - crown_width / 2, z0 + height]
        ]);
}

function socketed_left_wall_outline() = [
  [0, 2.8], [7, 2.8], [7, 173.2], [0, 173.2],
  [0, 135], [4, 138], [4, 124], [0, 127],
  [0, 49], [4, 52], [4, 38], [0, 41]
];

module dovetail_key(size, center) {
  // 0.4 mm nominal per-side clearance to the socket: key root 7.2 mm vs 8 mm mouth,
  // key tip 13.2 mm vs 14 mm socket interior, and 3.6 mm insertion depth vs 4 mm socket depth.
  translate([0, 0, tray_base])
    linear_extrude(height = tray_wall_height)
      polygon([
        [size, center - 3.6],
        [size + 3.6, center - 6.6],
        [size + 3.6, center + 6.6],
        [size, center + 3.6]
      ]);
}

module storage_tray() {
  size = tray_size;
  base = tray_base;
  wall = tray_wall;
  left_wall = 7;
  divider = 3;
  x_interior0 = left_wall;
  x_interior1 = size - wall;
  x_div_center = (x_interior0 + x_interior1) / 2;
  xdiv0 = x_div_center - divider / 2;
  xdiv1 = x_div_center + divider / 2;
  ydiv_center = (wall + size - wall) / 2;
  ydiv0 = ydiv_center - divider / 2;
  ydiv1 = ydiv_center + divider / 2;
  union() {
    cube([size, size, base]);
    translate([0, 0, base]) cube([size, wall, tray_wall_height]);
    translate([0, size - wall, base]) cube([size, wall, tray_wall_height]);

    // Left wall contains two recessed female vertical-dovetail sockets.
    translate([0, 0, base])
      linear_extrude(height = tray_wall_height, convexity = 6)
        polygon(socketed_left_wall_outline());

    translate([size - wall, wall, base]) cube([wall, size - 2 * wall, tray_wall_height]);
    translate([xdiv0, wall, base]) cube([divider, size - 2 * wall, tray_wall_height]);
    translate([wall, ydiv0, base]) cube([xdiv0 - wall, divider, tray_wall_height]);
    translate([xdiv1, ydiv0, base]) cube([size - wall - xdiv1, divider, tray_wall_height]);

    // Male keys on the right edge interlock with the next tray's left-edge sockets.
    dovetail_key(size, 45);
    dovetail_key(size, 131);

    // Low trapezoidal reference ribs inside each storage pocket.
    dovetail_rib(47, wall + 4, ydiv0 - wall - 8, base);
    dovetail_rib(132, wall + 4, ydiv0 - wall - 8, base);
    dovetail_rib(47, ydiv1 + 4, size - wall - ydiv1 - 8, base);
    dovetail_rib(132, ydiv1 + 4, size - wall - ydiv1 - 8, base);
  }
}

function center_finder_outline() = [
  [0, 0], [20, 0], [69, 49], [69, 82], [71, 82], [71, 49], [120, 0], [140, 0], [140, 95], [0, 95]
];

module center_finder() {
  union() {
    linear_extrude(height = gauge_height, convexity = 4)
      polygon(center_finder_outline());
    // Low reinforcement ribs outside the working envelope.
    translate([8, 86, gauge_height]) cube([124, 4, 4]);
    translate([8, 8, gauge_height]) cube([4, 68, 4]);
    translate([128, 8, gauge_height]) cube([4, 68, 4]);
  }
}

if (show_template) corner_template(radius_small, radius_large);
if (show_tray) translate([0, 0, 0]) storage_tray();
if (show_center_finder) translate([0, 0, 0]) center_finder();
