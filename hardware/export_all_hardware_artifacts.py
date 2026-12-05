"""
Generates GLB assembly from FreeCAD STL parts, BOM CSV/JSON, and Pin-Mapping CSV/JSON
from the single-source-of-truth hardware_spec.py.
"""

import csv
import json
import os
import sys
import trimesh
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "hardware"))
from hardware_spec import BOM_ITEMS, PIN_CONNECTIONS, WIRE_COLOR_CODES, MECHANICAL_DIMENSIONS_MM, get_hardware_summary

STL_DIR = os.path.join(ROOT, "hardware", "cad", "parts_stl")
GLB_PATH = os.path.join(ROOT, "hardware", "cad", "ABYSS_SCAN_Assembly.glb")
BOM_DIR = os.path.join(ROOT, "hardware", "bom")
WIRING_DIR = os.path.join(ROOT, "hardware", "wiring")
os.makedirs(BOM_DIR, exist_ok=True)
os.makedirs(WIRING_DIR, exist_ok=True)

PART_COLORS = {
    "Pressure_Cylinder_6061T6": [45, 95, 145, 255],
    "Top_EndCap_6061T6": [70, 120, 168, 255],
    "Bottom_EndCap_6061T6": [70, 120, 168, 255],
    "Viton_ORing_Seals": [34, 197, 94, 255],
    "Recovery_Lifting_Bail_SS316": [203, 213, 225, 255],
    "SubConn_MCBH6M_Bulkhead": [245, 158, 11, 255],
    "Internal_Chassis_Trays": [148, 163, 184, 255],
    "Main_Sensor_PCB_4Layer": [16, 185, 129, 255],
    "ESP32_S3_DevKitC_Controller": [30, 41, 59, 255],
    "RX_Analog_Frontend_ADS1256": [234, 179, 8, 255],
    "TX_MOSFET_Driver_Stage": [249, 115, 22, 255],
    "MicroSD_RTC_Logger": [59, 130, 246, 255],
    "Battery_4S2P_LiFePO4_Pack": [37, 99, 235, 255],
    "POMC_Isolation_Boom": [71, 85, 105, 255],
    "RM3100_Magnetometer_Module": [168, 85, 247, 255],
    "Keller_7LD_Pressure_Sensor": [6, 182, 212, 255],
    "DS18B20_Temp_Thermowell": [236, 72, 153, 255],
    "Potted_Coil_Pod_Housing": [30, 41, 59, 255],
    "EM_Transmitter_Coil_120T": [234, 88, 12, 255],
    "EM_Receiver_Coil_280T": [234, 179, 8, 255],
    "Landing_Skid_Frame_SS316": [148, 163, 184, 255],
}


def build_glb():
    scene = trimesh.Scene()
    for fname in sorted(os.listdir(STL_DIR)):
        if not fname.endswith(".stl"):
            continue
        part_name = fname[:-4]
        mesh = trimesh.load(os.path.join(STL_DIR, fname), force="mesh")
        # Convert mm -> meters and Z-up -> Y-up for glTF standard
        mesh.apply_scale(0.001)
        rot = trimesh.transformations.rotation_matrix(-np.pi / 2, [1, 0, 0])
        mesh.apply_transform(rot)
        color = PART_COLORS.get(part_name, [180, 195, 210, 255])
        mesh.visual.face_colors = np.tile(color, (len(mesh.faces), 1))
        scene.add_geometry(mesh, node_name=part_name, geom_name=part_name)
    scene.export(GLB_PATH)
    print(f"GLB exported: {GLB_PATH} ({os.path.getsize(GLB_PATH)} bytes)")


def export_bom():
    csv_path = os.path.join(BOM_DIR, "ABYSS_SCAN_BOM.csv")
    fields = ["ref", "subsystem", "name", "part_number", "manufacturer", "voltage", "ratings", "qty", "purpose", "datasheet", "indicative_unit_usd", "indicative_unit_inr", "alternatives"]
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        for row in BOM_ITEMS:
            w.writerow(row)
    json_path = os.path.join(BOM_DIR, "ABYSS_SCAN_BOM.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(get_hardware_summary(), f, indent=2)
    print(f"BOM exported: {csv_path}, {json_path}")


def export_wiring():
    csv_path = os.path.join(WIRING_DIR, "ABYSS_SCAN_Pin_Mapping.csv")
    fields = ["id", "view", "src_comp", "src_pin", "dst_comp", "dst_pin", "signal", "interface", "color", "voltage", "direction"]
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for row in PIN_CONNECTIONS:
            w.writerow(row)
    json_path = os.path.join(WIRING_DIR, "ABYSS_SCAN_Wiring.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump({"wire_color_codes": WIRE_COLOR_CODES, "connections": PIN_CONNECTIONS}, f, indent=2)
    print(f"Wiring exported: {csv_path}, {json_path}")


if __name__ == "__main__":
    build_glb()
    export_bom()
    export_wiring()
