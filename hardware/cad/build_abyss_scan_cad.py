"""
ABYSS-SCAN (SIH26064) — Parametric Mechanical CAD Generator for FreeCADCmd
Generates editable FreeCAD (.FCStd), STEP (.step), multi-part STL meshes,
and dimensioned SVG technical cross-section drawings from real dimensions.
Run with: "D:\\Chrome Downloads\\bin\\freecadcmd.exe" hardware/cad/build_abyss_scan_cad.py
"""

import os
import sys
import math

import FreeCAD as App
import Part
import Mesh
import Import

BASE_DIR = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else r"d:\STUDIES\DCH 05\hardware\cad"
OUT_DIR = BASE_DIR
STL_DIR = os.path.join(OUT_DIR, "parts_stl")
DRAWINGS_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "drawings"))
os.makedirs(STL_DIR, exist_ok=True)
os.makedirs(DRAWINGS_DIR, exist_ok=True)


def make_tube(outer_r: float, inner_r: float, height: float, z0: float = 0.0):
    outer = Part.makeCylinder(outer_r, height, App.Vector(0, 0, z0))
    inner = Part.makeCylinder(inner_r, height, App.Vector(0, 0, z0))
    return outer.cut(inner)


def make_torus_oring(major_r: float, minor_r: float, z_center: float):
    return Part.makeTorus(major_r, minor_r, App.Vector(0, 0, z_center))


def build_assembly():
    doc = App.newDocument("ABYSS_SCAN_Assembly")

    # Coordinate frame: Z=0 is seabed touchdown plane.
    # Landing skid feet sit at Z=0..18mm; Coil pod centered around Z=65..113mm;
    # Magnetometer isolation boom Z=113..225mm; Main housing bottom cap at Z=225mm;
    # Main cylinder Z=247..607mm; Top cap Z=607..629mm; Recovery bail Z=629..680mm.

    parts = []

    def add_part(name: str, shape: Part.Shape, subsystem: str):
        obj = doc.addObject("Part::Feature", name)
        obj.Shape = shape
        parts.append((name, obj, subsystem))
        return obj

    # 1. Outer Pressure Cylinder (6061-T6 Anodized Aluminum: OD 168mm, ID 148mm, L 360mm)
    cyl = make_tube(84.0, 74.0, 360.0, z0=247.0)
    add_part("Pressure_Cylinder_6061T6", cyl, "Mechanical")

    # 2. Top End-Cap with shoulder & 8x M6 fastener bosses
    top_cap_flange = Part.makeCylinder(84.0, 22.0, App.Vector(0, 0, 607.0))
    top_cap_spigot = Part.makeCylinder(73.7, 18.0, App.Vector(0, 0, 589.0))
    top_cap = top_cap_flange.fuse(top_cap_spigot)
    # Bore for SubConn 6-pin bulkhead connector
    top_cap = top_cap.cut(Part.makeCylinder(11.0, 45.0, App.Vector(34.0, 0, 585.0)))
    add_part("Top_EndCap_6061T6", top_cap, "Mechanical")

    # 3. Bottom End-Cap with shoulder & sensor ports
    bot_cap_flange = Part.makeCylinder(84.0, 22.0, App.Vector(0, 0, 225.0))
    bot_cap_spigot = Part.makeCylinder(73.7, 18.0, App.Vector(0, 0, 247.0))
    bot_cap = bot_cap_flange.fuse(bot_cap_spigot)
    # Pressure transducer port & cable gland ports
    bot_cap = bot_cap.cut(Part.makeCylinder(7.0, 45.0, App.Vector(-35.0, 0, 220.0)))
    bot_cap = bot_cap.cut(Part.makeCylinder(8.0, 45.0, App.Vector(32.0, 0, 220.0)))
    add_part("Bottom_EndCap_6061T6", bot_cap, "Mechanical")

    # 4. Dual Viton O-Ring Seals (AS568-256)
    oring_top_1 = make_torus_oring(73.8, 1.76, 599.0)
    oring_top_2 = make_torus_oring(73.8, 1.76, 593.0)
    oring_bot_1 = make_torus_oring(73.8, 1.76, 255.0)
    oring_bot_2 = make_torus_oring(73.8, 1.76, 261.0)
    add_part("Viton_ORing_Seals", oring_top_1.fuse(oring_top_2).fuse(oring_bot_1).fuse(oring_bot_2), "Sealing")

    # 5. Recovery Bail / Lifting Eye + SubConn Bulkhead Connector
    bail_base = Part.makeCylinder(16.0, 12.0, App.Vector(0, 0, 629.0))
    bail_ring = make_torus_oring(20.0, 5.5, 658.0)
    bail_ring.rotate(App.Vector(0, 0, 658.0), App.Vector(1, 0, 0), 90)
    add_part("Recovery_Lifting_Bail_SS316", bail_base.fuse(bail_ring), "Recovery")

    subconn = Part.makeCylinder(12.5, 38.0, App.Vector(34.0, 0, 616.0))
    add_part("SubConn_MCBH6M_Bulkhead", subconn, "Connector")

    # 6. Internal Chassis Tie-Rods & Electronics Trays
    rod1 = Part.makeCylinder(2.5, 325.0, App.Vector(-58.0, 0, 265.0))
    rod2 = Part.makeCylinder(2.5, 325.0, App.Vector(58.0, 0, 265.0))
    tray_upper = Part.makeBox(124.0, 98.0, 3.0, App.Vector(-62.0, -49.0, 480.0))
    tray_battery = Part.makeBox(132.0, 82.0, 4.0, App.Vector(-66.0, -41.0, 315.0))
    add_part("Internal_Chassis_Trays", rod1.fuse(rod2).fuse(tray_upper).fuse(tray_battery), "Mechanical")

    # 7. Main 4-Layer PCB (120 x 95 x 1.6 mm) + ESP32-S3 Module
    pcb = Part.makeBox(120.0, 95.0, 1.6, App.Vector(-60.0, -47.5, 485.0))
    add_part("Main_Sensor_PCB_4Layer", pcb, "Electronics")

    esp32 = Part.makeBox(69.0, 25.4, 8.0, App.Vector(-48.0, -35.0, 486.6))
    add_part("ESP32_S3_DevKitC_Controller", esp32, "Electronics")

    rx_afe_shield = Part.makeBox(42.0, 34.0, 9.0, App.Vector(10.0, 8.0, 486.6))
    add_part("RX_Analog_Frontend_ADS1256", rx_afe_shield, "Electronics")

    tx_stage = Part.makeBox(36.0, 28.0, 14.0, App.Vector(14.0, -36.0, 486.6))
    add_part("TX_MOSFET_Driver_Stage", tx_stage, "Electronics")

    microsd = Part.makeBox(18.0, 16.0, 4.5, App.Vector(-48.0, 22.0, 486.6))
    add_part("MicroSD_RTC_Logger", microsd, "Electronics")

    # 8. 4S2P LiFePO4 Battery Pack (140 x 75 x 68 mm)
    # Oriented vertically/compactly inside 148mm ID cylinder: 75x68 footprint fits comfortably inside R=74mm (diagonal 101mm < 148mm)
    battery = Part.makeBox(75.0, 68.0, 140.0, App.Vector(-37.5, -34.0, 322.0))
    add_part("Battery_4S2P_LiFePO4_Pack", battery, "Power")

    # 9. Non-Magnetic POM-C Isolation Boom + RM3100 Magnetometer Pod
    boom = make_tube(42.0, 35.0, 112.0, z0=113.0)
    add_part("POMC_Isolation_Boom", boom, "Mechanical")

    mag_pcb = Part.makeBox(26.0, 26.0, 6.0, App.Vector(-13.0, -13.0, 195.0))
    add_part("RM3100_Magnetometer_Module", mag_pcb, "Sensing")

    # 10. External Pressure Transducer (Keller 7LD) & Temperature Probe (DS18B20)
    keller = Part.makeCylinder(9.5, 42.0, App.Vector(-35.0, 0, 192.0))
    add_part("Keller_7LD_Pressure_Sensor", keller, "Sensing")

    temp_probe = Part.makeCylinder(4.0, 36.0, App.Vector(32.0, 0, 196.0))
    add_part("DS18B20_Temp_Thermowell", temp_probe, "Sensing")

    # 11. Lower Coaxial EM Coil Pod (POM-C Epoxy-Potted Shell + TX Coil + RX Coil)
    coil_pod = make_tube(95.0, 38.0, 48.0, z0=65.0)
    coil_pod_cap = Part.makeCylinder(95.0, 6.0, App.Vector(0, 0, 107.0))
    add_part("Potted_Coil_Pod_Housing", coil_pod.fuse(coil_pod_cap), "Sensing")

    tx_coil = make_tube(80.0, 68.0, 22.0, z0=74.0)
    add_part("EM_Transmitter_Coil_120T", tx_coil, "Sensing")

    rx_coil = make_tube(55.0, 46.0, 18.0, z0=76.0)
    add_part("EM_Receiver_Coil_280T", rx_coil, "Sensing")

    # 12. 3-Legged SS316 Seabed Landing & Stability Skid + Protective Bumper Ring
    bumper_ring = make_tube(210.0, 198.0, 14.0, z0=12.0)
    skid_parts = [bumper_ring]
    for k in range(3):
        ang = math.radians(k * 120.0)
        x_top, y_top = 84.0 * math.cos(ang), 84.0 * math.sin(ang)
        x_bot, y_bot = 204.0 * math.cos(ang), 204.0 * math.sin(ang)
        p1 = App.Vector(x_top, y_top, 236.0)
        p2 = App.Vector(x_bot, y_bot, 14.0)
        vec = p2.sub(p1)
        leg = Part.makeCylinder(8.0, vec.Length, p1, vec.normalize())
        foot = Part.makeCylinder(24.0, 14.0, App.Vector(x_bot, y_bot, 0.0))
        collar = Part.makeCylinder(12.0, 18.0, App.Vector(x_top, y_top, 227.0))
        skid_parts.extend([leg, foot, collar])

    skid_union = skid_parts[0]
    for sp in skid_parts[1:]:
        skid_union = skid_union.fuse(sp)
    add_part("Landing_Skid_Frame_SS316", skid_union, "Mechanical")

    doc.recompute()

    # Save native FreeCAD document
    fcstd_path = os.path.join(OUT_DIR, "ABYSS_SCAN_Assembly.FCStd")
    doc.saveAs(fcstd_path)

    # Export STEP assembly
    step_path = os.path.join(OUT_DIR, "ABYSS_SCAN_Assembly.step")
    Import.export([obj for _, obj, _ in parts], step_path)

    # Export combined STL & individual part STLs
    all_mesh = Mesh.Mesh()
    for name, obj, _ in parts:
        part_stl = os.path.join(STL_DIR, f"{name}.stl")
        mesh = Mesh.Mesh()
        mesh.addFacets(obj.Shape.tessellate(0.4))
        mesh.write(part_stl)
        all_mesh.addMesh(mesh)
    combined_stl = os.path.join(OUT_DIR, "ABYSS_SCAN_Assembly.stl")
    all_mesh.write(combined_stl)

    # Generate dimensioned SVG cross-section & side elevation drawing
    svg_path = os.path.join(DRAWINGS_DIR, "ABYSS_SCAN_Mechanical_Drawing.svg")
    write_technical_drawing_svg(svg_path)

    print(f"CAD Export Complete: {fcstd_path}, {step_path}, {combined_stl}, {svg_path}")


def write_technical_drawing_svg(svg_path: str):
    svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 820" width="1100" height="820">
  <rect width="1100" height="820" fill="#061224"/>
  <rect x="20" y="20" width="1060" height="780" fill="none" stroke="#1e4976" stroke-width="2"/>
  <text x="40" y="55" fill="#38bdf8" font-family="monospace" font-size="20" font-weight="bold">ABYSS-SCAN (SIH26064) — MECHANICAL CROSS-SECTION &amp; GENERAL ARRANGEMENT</text>
  <text x="40" y="78" fill="#94a3b8" font-family="monospace" font-size="12">UNITS: mm | HOUSING: 6061-T6 ANODIZED AL (CONCEPTUAL) | SEALS: 2x VITON AS568-256 | UNTESTED VIRTUAL CAD</text>

  <!-- Centerline -->
  <line x1="340" y1="110" x2="340" y2="740" stroke="#334155" stroke-dasharray="10,5,2,5" stroke-width="1.5"/>

  <!-- Recovery Bail (Z=629..680 -> y=170..120) -->
  <circle cx="340" cy="142" r="22" fill="none" stroke="#cbd5e1" stroke-width="6"/>
  <rect x="324" y="162" width="32" height="12" fill="#94a3b8"/>

  <!-- SubConn Bulkhead -->
  <rect x="366" y="150" width="20" height="28" fill="#f59e0b" stroke="#fbbf24"/>

  <!-- Top End Cap (Z=607..629 -> y=174..196) -->
  <rect x="256" y="174" width="168" height="22" fill="#1e3a5f" stroke="#38bdf8" stroke-width="1.5"/>
  <rect x="266" y="196" width="148" height="18" fill="#1e3a5f" stroke="#38bdf8" stroke-width="1"/>
  <!-- Top O-rings -->
  <circle cx="265" cy="202" r="3" fill="#22c55e"/>
  <circle cx="415" cy="202" r="3" fill="#22c55e"/>
  <circle cx="265" cy="209" r="3" fill="#22c55e"/>
  <circle cx="415" cy="209" r="3" fill="#22c55e"/>

  <!-- Pressure Cylinder Walls (Z=247..607 -> y=196..536) -->
  <rect x="256" y="196" width="10" height="340" fill="#0f2942" stroke="#38bdf8" stroke-width="1.5"/>
  <rect x="414" y="196" width="10" height="340" fill="#0f2942" stroke="#38bdf8" stroke-width="1.5"/>
  <!-- Internal Cavity -->
  <rect x="266" y="214" width="148" height="304" fill="#091a30"/>

  <!-- Main PCB Tray + ESP32-S3 (y=245..310) -->
  <rect x="280" y="255" width="120" height="4" fill="#10b981"/>
  <rect x="292" y="238" width="60" height="16" fill="#1e293b" stroke="#34d399"/>
  <rect x="360" y="241" width="32" height="13" fill="#334155" stroke="#eab308"/>

  <!-- 4S2P LiFePO4 Battery Pack (y=340..470) -->
  <rect x="302" y="345" width="76" height="130" fill="#1d4ed8" fill-opacity="0.45" stroke="#60a5fa" stroke-width="1.5"/>
  <text x="340" y="415" fill="#e2e8f0" font-family="monospace" font-size="11" text-anchor="middle">4S2P LiFePO4</text>
  <text x="340" y="430" fill="#93c5fd" font-family="monospace" font-size="10" text-anchor="middle">12.8V 6.0Ah</text>

  <!-- Bottom End Cap (y=536..558) -->
  <rect x="266" y="518" width="148" height="18" fill="#1e3a5f" stroke="#38bdf8" stroke-width="1"/>
  <rect x="256" y="536" width="168" height="22" fill="#1e3a5f" stroke="#38bdf8" stroke-width="1.5"/>
  <circle cx="265" cy="526" r="3" fill="#22c55e"/>
  <circle cx="415" cy="526" r="3" fill="#22c55e"/>

  <!-- Non-magnetic POM-C Boom + RM3100 Magnetometer (y=558..640) -->
  <rect x="298" y="558" width="84" height="82" fill="#1e293b" fill-opacity="0.6" stroke="#64748b"/>
  <rect x="325" y="576" width="30" height="10" fill="#a855f7"/>
  <!-- Keller 7LD & Temp Probe -->
  <rect x="275" y="558" width="14" height="30" fill="#06b6d4"/>
  <rect x="392" y="558" width="8" height="26" fill="#ec4899"/>

  <!-- Lower Coaxial EM Coil Pod (y=640..688) -->
  <rect x="245" y="640" width="190" height="48" rx="6" fill="#0f172a" stroke="#f97316" stroke-width="1.5"/>
  <!-- TX Coil -->
  <rect x="260" y="652" width="14" height="24" fill="#ea580c"/>
  <rect x="406" y="652" width="14" height="24" fill="#ea580c"/>
  <!-- RX Coil -->
  <rect x="285" y="655" width="10" height="18" fill="#eab308"/>
  <rect x="385" y="655" width="10" height="18" fill="#eab308"/>

  <!-- Landing Skid Legs & Seabed Line (y=720) -->
  <line x1="256" y1="548" x2="155" y2="710" stroke="#94a3b8" stroke-width="8"/>
  <line x1="424" y1="548" x2="525" y2="710" stroke="#94a3b8" stroke-width="8"/>
  <rect x="135" y="710" width="40" height="10" fill="#cbd5e1"/>
  <rect x="505" y="710" width="40" height="10" fill="#cbd5e1"/>
  <line x1="90" y1="720" x2="590" y2="720" stroke="#475569" stroke-width="2" stroke-dasharray="6,4"/>

  <!-- Dimension Callouts -->
  <line x1="256" y1="100" x2="424" y2="100" stroke="#38bdf8" stroke-width="1"/>
  <text x="340" y="94" fill="#38bdf8" font-family="monospace" font-size="12" text-anchor="middle">OD 168.0 mm (ID 148.0 mm, Wall 10.0 mm)</text>

  <line x1="135" y1="755" x2="545" y2="755" stroke="#38bdf8" stroke-width="1"/>
  <text x="340" y="772" fill="#38bdf8" font-family="monospace" font-size="12" text-anchor="middle">LANDING SKID FOOTPRINT: Ø 420.0 mm</text>

  <line x1="590" y1="120" x2="590" y2="720" stroke="#38bdf8" stroke-width="1"/>
  <text x="605" y="420" fill="#38bdf8" font-family="monospace" font-size="12">TOTAL H: 680 mm</text>

  <!-- Engineering Callout Table -->
  <g font-family="monospace" font-size="12" fill="#e2e8f0">
    <text x="640" y="145" fill="#38bdf8" font-weight="bold">COMPONENT CALLOUTS</text>
    <text x="640" y="175">1. Recovery Eye (SS316 M12) &amp; SubConn MCBH6M</text>
    <text x="640" y="202">2. Top End-Cap + Dual Viton AS568-256 O-Rings</text>
    <text x="640" y="230">3. Main 4-Layer PCB (120x95 mm) + ESP32-S3</text>
    <text x="640" y="258">4. RX AFE (INA826 + OPA2376 + ADS1256 24-bit)</text>
    <text x="640" y="286">5. TX Stage (TC4427 + 2x IRLZ44N MOSFETs)</text>
    <text x="640" y="314">6. 4S2P LiFePO4 Battery Pack (12.8V, 6.0Ah)</text>
    <text x="640" y="342">7. 6061-T6 Pressure Cylinder (L=360 mm)</text>
    <text x="640" y="370">8. Keller 7LD Pressure Transducer (0-100 bar)</text>
    <text x="640" y="398">9. DS18B20 SS316L Water Temp Thermowell</text>
    <text x="640" y="426">10. POM-C Isolation Boom + RM3100 Mag (110mm sep)</text>
    <text x="640" y="454">11. EM TX Coil (OD 160mm, 120T, 4.8mH)</text>
    <text x="640" y="482">12. EM RX Coil (OD 110mm, 280T, 18.5mH)</text>
    <text x="640" y="510">13. 3-Leg SS316 Seabed Skid + HDPE Bumper</text>
  </g>
</svg>'''
    with open(svg_path, "w", encoding="utf-8") as f:
        f.write(svg)


if __name__ in ("__main__", "<string>", "build_abyss_scan_cad"):
    build_assembly()
