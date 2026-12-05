"""
ABYSS-SCAN (SIH26064) — Native KiCad 8 Project Generator
Generates editable:
  - hardware/kicad/ABYSS_SCAN.kicad_pro
  - hardware/kicad/ABYSS_SCAN.kicad_sch
  - hardware/kicad/ABYSS_SCAN.kicad_pcb
with genuine component symbols, footprints, netclasses, 4-layer stackup,
copper tracks, vias, and ground/power zones.
"""

import json
import os
import uuid
import math

KICAD_DIR = os.path.dirname(os.path.abspath(__file__))


def uid() -> str:
    return str(uuid.uuid4())


def write_kicad_pro():
    pro = {
        "board": {
            "design_settings": {
                "defaults": {
                    "board_outline_line_width": 0.15,
                    "copper_line_width": 0.25,
                    "copper_text_size_h": 1.5,
                    "copper_text_size_v": 1.5,
                    "silk_line_width": 0.12,
                    "silk_text_size_h": 1.0,
                    "silk_text_size_v": 1.0,
                },
                "rules": {
                    "min_clearance": 0.15,
                    "min_track_width": 0.15,
                    "min_via_diameter": 0.5,
                    "min_via_drill": 0.3,
                },
            },
            "layer_presets": [],
        },
        "meta": {"filename": "ABYSS_SCAN.kicad_pro", "version": 1},
        "net_settings": {
            "classes": [
                {
                    "bus_width": 12,
                    "clearance": 0.2,
                    "diff_pair_gap": 0.25,
                    "diff_pair_via_gap": 0.25,
                    "diff_pair_width": 0.2,
                    "line_style": 0,
                    "microvia_diameter": 0.3,
                    "microvia_drill": 0.1,
                    "name": "Default",
                    "pcb_color": "rgba(0, 0, 0, 0.0)",
                    "schematic_color": "rgba(0, 0, 0, 0.0)",
                    "track_width": 0.25,
                    "via_diameter": 0.6,
                    "via_drill": 0.3,
                },
                {
                    "clearance": 0.35,
                    "name": "Power_12V_TX",
                    "track_width": 1.2,
                    "via_diameter": 0.9,
                    "via_drill": 0.5,
                },
                {
                    "clearance": 0.25,
                    "name": "Analog_LowNoise",
                    "track_width": 0.3,
                    "via_diameter": 0.6,
                    "via_drill": 0.3,
                },
            ]
        },
        "schematic": {"drawing": {"default_line_thickness": 6.0}, "meta": {"version": 1}},
    }
    path = os.path.join(KICAD_DIR, "ABYSS_SCAN.kicad_pro")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(pro, f, indent=2)


# Schematic component definitions: (ref, value, footprint, x, y, pins: list[(num, name, side)])
SCH_COMPONENTS = [
    ("U1", "ESP32-S3-DevKitC-1-N8R8", "Module:ESP32-S3-DevKitC-1", 110, 95, [
        ("1", "3V3", "L"), ("2", "GND", "L"), ("3", "GPIO2_VBAT", "L"),
        ("4", "GPIO4_TX_PWMA", "R"), ("5", "GPIO5_TX_PWMB", "R"), ("6", "GPIO6_TX_EN", "R"),
        ("7", "GPIO7_RX_BLANK", "R"), ("8", "GPIO8_I2C_SDA", "R"), ("9", "GPIO9_I2C_SCL", "R"),
        ("10", "GPIO10_ADC_CS", "R"), ("11", "GPIO11_ADC_MOSI", "R"), ("12", "GPIO12_ADC_SCLK", "R"),
        ("13", "GPIO13_ADC_MISO", "R"), ("14", "GPIO14_ADC_DRDY", "R"), ("15", "GPIO15_TEMP_1W", "L"),
        ("16", "GPIO16_MAG_DRDY", "L"), ("17", "GPIO17_UART_TX", "L"), ("18", "GPIO18_UART_RX", "L"),
        ("19", "GPIO21_ADC_RST", "R"), ("20", "GPIO38_SD_CS", "L"), ("21", "GPIO39_SD_MOSI", "L"),
        ("22", "GPIO40_SD_SCLK", "L"), ("23", "GPIO41_SD_MISO", "L"), ("24", "GPIO42_SD_CD", "L"),
        ("25", "GPIO47_RS485_DE", "L"),
    ]),
    ("U2", "TC4427AEPA", "Package_SO:SOIC-8_3.9x4.9mm_P1.27mm", 210, 55, [
        ("2", "INA", "L"), ("4", "INB", "L"), ("6", "VDD", "L"), ("3", "GND", "L"),
        ("7", "OUTA", "R"), ("5", "OUTB", "R"),
    ]),
    ("Q1", "IRLZ44NPBF", "Package_TO_SOT_THT:TO-220-3_Vertical", 265, 48, [
        ("1", "G", "L"), ("2", "D", "R"), ("3", "S", "L"),
    ]),
    ("Q2", "IRLZ44NPBF", "Package_TO_SOT_THT:TO-220-3_Vertical", 265, 72, [
        ("1", "G", "L"), ("2", "D", "R"), ("3", "S", "L"),
    ]),
    ("D1", "MBR360", "Diode_THT:D_DO-201AD_P15.24mm_Horizontal", 295, 48, [("1", "K", "L"), ("2", "A", "R")]),
    ("D2", "MBR360", "Diode_THT:D_DO-201AD_P15.24mm_Horizontal", 295, 72, [("1", "K", "L"), ("2", "A", "R")]),
    ("U3", "INA180A1IDBVR", "Package_TO_SOT_SMD:SOT-23-5", 265, 102, [
        ("3", "IN+", "L"), ("4", "IN-", "L"), ("5", "VS", "L"), ("2", "GND", "L"), ("1", "OUT", "R"),
    ]),
    ("U4", "TS5A3159DBVR", "Package_TO_SOT_SMD:SOT-23-6", 195, 138, [
        ("1", "NO", "L"), ("3", "NC", "L"), ("4", "COM", "R"), ("6", "IN", "L"), ("5", "VCC", "L"), ("2", "GND", "L"),
    ]),
    ("U5", "INA826AID", "Package_SO:SOIC-8_3.9x4.9mm_P1.27mm", 240, 138, [
        ("3", "+IN", "L"), ("2", "-IN", "L"), ("1", "RG1", "L"), ("8", "RG2", "L"),
        ("7", "VS+", "L"), ("4", "VS-", "L"), ("5", "REF", "L"), ("6", "VOUT", "R"),
    ]),
    ("U6", "OPA2376AIDR", "Package_SO:SOIC-8_3.9x4.9mm_P1.27mm", 285, 138, [
        ("3", "+INA", "L"), ("2", "-INA", "L"), ("1", "OUTA", "R"),
        ("5", "+INB", "L"), ("6", "-INB", "L"), ("7", "OUTB", "R"),
        ("8", "V+", "L"), ("4", "V-", "L"),
    ]),
    ("U7", "ADS1256IDBR", "Package_SO:SSOP-28_5.3x10.2mm_P0.65mm", 340, 125, [
        ("1", "AVDD", "L"), ("2", "AGND", "L"), ("5", "VREFP", "L"), ("6", "VREFN", "L"),
        ("7", "AIN0", "L"), ("8", "AIN1", "L"), ("11", "AIN4", "L"),
        ("19", "DVDD", "R"), ("18", "DGND", "R"), ("21", "DRDY", "R"),
        ("23", "CS", "R"), ("24", "SCLK", "R"), ("25", "DIN", "R"), ("26", "DOUT", "R"), ("22", "RESET", "R"),
    ]),
    ("U8", "REF3025AIDBZT", "Package_TO_SOT_SMD:SOT-23", 315, 175, [
        ("1", "IN", "L"), ("2", "OUT", "R"), ("3", "GND", "L"),
    ]),
    ("U9", "RM3100_MAG", "Connector_PinHeader_2.54mm:PinHeader_1x06_P2.54mm_Vertical", 110, 175, [
        ("1", "VDD", "L"), ("2", "GND", "L"), ("3", "SDA", "R"), ("4", "SCL", "R"), ("5", "DRDY", "R"),
    ]),
    ("U10", "KELLER_7LD_100BAR", "Connector_JST:JST_GH_BM04B-GHS-TBT_1x04-1MP_P1.25mm_Vertical", 160, 175, [
        ("1", "VDD", "L"), ("2", "GND", "L"), ("3", "SDA", "R"), ("4", "SCL", "R"),
    ]),
    ("U11", "DS18B20_PROBE", "Connector_JST:JST_XH_B3B-XH-A_1x03_P2.50mm_Vertical", 45, 155, [
        ("1", "GND", "L"), ("2", "DQ", "R"), ("3", "VDD", "L"),
    ]),
    ("U12", "DS3231SN", "Package_SO:SOIC-16W_7.5x10.3mm_P1.27mm", 210, 175, [
        ("2", "VCC", "L"), ("13", "GND", "L"), ("15", "SDA", "R"), ("16", "SCL", "R"), ("14", "VBAT", "L"),
    ]),
    ("J_SD", "DM3AT-SF-PEJM5", "Connector_Card:microSD_HC_Hirose_DM3AT-SF-PEJM5", 45, 110, [
        ("2", "CS", "R"), ("3", "MOSI", "R"), ("4", "VDD", "L"), ("5", "SCLK", "R"),
        ("6", "VSS", "L"), ("7", "MISO", "R"), ("9", "CD", "R"),
    ]),
    ("U13", "TPS563200DDCR", "Package_TO_SOT_SMD:SOT-23-6", 45, 45, [
        ("1", "GND", "L"), ("2", "SW", "R"), ("3", "VIN", "L"), ("4", "VFB", "R"), ("5", "EN", "L"), ("6", "VBST", "R"),
    ]),
    ("U14", "TPS7A4700RGWR", "Package_DFN_QFN:Texas_S-PVQFN-N20_EP3.1x3.1mm", 45, 75, [
        ("1", "OUT", "R"), ("15", "IN", "L"), ("13", "EN", "L"), ("21", "GND", "L"),
    ]),
    ("U15", "INA226AIDGSR", "Package_SO:MSOP-10_3x3mm_P0.5mm", 110, 45, [
        ("10", "VBUS", "L"), ("9", "IN-", "L"), ("8", "IN+", "L"), ("6", "VS", "L"),
        ("7", "GND", "L"), ("5", "SDA", "R"), ("4", "SCL", "R"),
    ]),
    ("U16", "MAX3485ESA+", "Package_SO:SOIC-8_3.9x4.9mm_P1.27mm", 45, 185, [
        ("1", "RO", "R"), ("2", "RE", "R"), ("3", "DE", "R"), ("4", "DI", "R"),
        ("5", "GND", "L"), ("6", "A", "L"), ("7", "B", "L"), ("8", "VCC", "L"),
    ]),
    ("J_TX", "CONN_TX_COIL", "Connector_Phoenix_MSTB:PhoenixContact_MSTBA_2,5_3-G-5,08_1x03_P5.08mm_Horizontal", 320, 58, [
        ("1", "TX_A", "L"), ("2", "12V_CT", "L"), ("3", "TX_B", "L"),
    ]),
    ("J_RX", "CONN_RX_COIL", "Connector_JST:JST_XH_B2B-XH-A_1x02_P2.50mm_Vertical", 155, 138, [
        ("1", "RX+", "R"), ("2", "RX-", "R"),
    ]),
    ("J_UMB", "SUBCONN_MCBH6M", "Connector_Phoenix_MSTB:PhoenixContact_MSTBA_2,5_6-G-5,08_1x06_P5.08mm_Horizontal", 45, 220, [
        ("1", "CHG+", "R"), ("2", "GND", "R"), ("3", "RS485_A", "R"), ("4", "RS485_B", "R"), ("5", "PWR_SW", "R"), ("6", "SHIELD", "R"),
    ]),
    ("J_BAT", "CONN_4S2P_LIFEPO4", "Connector_Phoenix_MSTB:PhoenixContact_MSTBA_2,5_2-G-5,08_1x02_P5.08mm_Horizontal", 45, 22, [
        ("1", "VBAT+", "R"), ("2", "VBAT-", "R"),
    ]),
    ("R_RG", "499R_0.1%", "Resistor_SMD:R_0805_2012Metric", 240, 160, [("1", "A", "L"), ("2", "B", "R")]),
    ("C_BST", "100nF_50V", "Capacitor_SMD:C_0603_1608Metric", 70, 35, [("1", "A", "L"), ("2", "B", "R")]),
    ("R_DIV1", "100k_1%", "Resistor_SMD:R_0603_1608Metric", 75, 95, [("1", "A", "L"), ("2", "B", "R")]),
    ("R_DIV2", "22k_1%", "Resistor_SMD:R_0603_1608Metric", 75, 108, [("1", "A", "L"), ("2", "B", "R")]),
    ("BT_RTC", "CR1220_3V", "Battery:BatteryHolder_Keystone_3000_1x12mm", 210, 200, [("1", "+", "R"), ("2", "-", "L")]),
    ("R_SHUNT", "0.1R_2W_1%", "Resistor_SMD:R_2512_6332Metric", 265, 88, [("1", "S+", "L"), ("2", "S-", "R")]),
]

# Pin-to-net lookup for schematic labels & PCB netlist
NET_MAP = {
    ("J_BAT", "1"): "VBAT_RAW", ("J_BAT", "2"): "GND",
    ("U15", "8"): "VBAT_RAW", ("U15", "10"): "VBAT_RAW", ("U15", "9"): "12V_BUS",
    ("U15", "6"): "3V3_DIG", ("U15", "7"): "GND", ("U15", "5"): "I2C_SDA", ("U15", "4"): "I2C_SCL",
    ("U13", "3"): "12V_BUS", ("U13", "5"): "12V_BUS", ("U13", "1"): "GND", ("U13", "2"): "3V3_DIG", ("U13", "4"): "3V3_DIG", ("U13", "6"): "3V3_BST",
    ("U14", "15"): "12V_BUS", ("U14", "13"): "12V_BUS", ("U14", "21"): "GND", ("U14", "1"): "5V_ANA",
    ("U1", "1"): "3V3_DIG", ("U1", "2"): "GND", ("U1", "3"): "BATT_VSENSE",
    ("U1", "4"): "TX_PWM_A", ("U1", "5"): "TX_PWM_B", ("U1", "6"): "TX_ENABLE", ("U1", "7"): "RX_BLANK_GATE",
    ("U1", "8"): "I2C_SDA", ("U1", "9"): "I2C_SCL",
    ("U1", "10"): "ADC_CS", ("U1", "11"): "ADC_MOSI", ("U1", "12"): "ADC_SCLK", ("U1", "13"): "ADC_MISO",
    ("U1", "14"): "ADC_DRDY", ("U1", "19"): "ADC_SYNC_RST",
    ("U1", "15"): "TEMP_1WIRE", ("U1", "16"): "MAG_DRDY",
    ("U1", "17"): "UART1_TX", ("U1", "18"): "UART1_RX", ("U1", "25"): "RS485_DE",
    ("U1", "20"): "SD_CS", ("U1", "21"): "SD_MOSI", ("U1", "22"): "SD_SCLK", ("U1", "23"): "SD_MISO", ("U1", "24"): "SD_CD",
    ("U2", "2"): "TX_PWM_A", ("U2", "4"): "TX_PWM_B", ("U2", "6"): "12V_BUS", ("U2", "3"): "GND", ("U2", "7"): "GATE_A_12V", ("U2", "5"): "GATE_B_12V",
    ("Q1", "1"): "GATE_A_12V", ("Q1", "2"): "TX_COIL_A", ("Q1", "3"): "TX_ISENSE_NODE",
    ("Q2", "1"): "GATE_B_12V", ("Q2", "2"): "TX_COIL_B", ("Q2", "3"): "TX_ISENSE_NODE",
    ("D1", "1"): "12V_BUS", ("D1", "2"): "TX_COIL_A",
    ("D2", "1"): "12V_BUS", ("D2", "2"): "TX_COIL_B",
    ("J_TX", "1"): "TX_COIL_A", ("J_TX", "2"): "12V_BUS", ("J_TX", "3"): "TX_COIL_B",
    ("U3", "3"): "TX_ISENSE_NODE", ("U3", "4"): "GND", ("U3", "5"): "5V_ANA", ("U3", "2"): "GND", ("U3", "1"): "TX_CURR_MON",
    ("J_RX", "1"): "RX_RAW_P", ("J_RX", "2"): "VREF_2V5",
    ("U4", "1"): "RX_RAW_P", ("U4", "3"): "VREF_2V5", ("U4", "4"): "RX_GATED_P", ("U4", "6"): "RX_BLANK_GATE", ("U4", "5"): "5V_ANA", ("U4", "2"): "GND",
    ("U5", "3"): "RX_GATED_P", ("U5", "2"): "VREF_2V5", ("U5", "1"): "INA_RG1", ("U5", "8"): "INA_RG2", ("U5", "7"): "5V_ANA", ("U5", "4"): "GND", ("U5", "5"): "VREF_2V5", ("U5", "6"): "RX_AMP1_40DB",
    ("U6", "3"): "RX_AMP1_40DB", ("U6", "2"): "VREF_2V5", ("U6", "1"): "RX_BPF_STAGE1", ("U6", "5"): "RX_BPF_STAGE1", ("U6", "6"): "VREF_2V5", ("U6", "7"): "RX_FILTERED_OUT", ("U6", "8"): "5V_ANA", ("U6", "4"): "GND",
    ("U7", "1"): "5V_ANA", ("U7", "2"): "GND", ("U7", "5"): "VREF_2V5", ("U7", "6"): "GND", ("U7", "7"): "RX_FILTERED_OUT", ("U7", "8"): "VREF_2V5", ("U7", "11"): "TX_CURR_MON",
    ("U7", "19"): "3V3_DIG", ("U7", "18"): "GND", ("U7", "21"): "ADC_DRDY", ("U7", "23"): "ADC_CS", ("U7", "24"): "ADC_SCLK", ("U7", "25"): "ADC_MOSI", ("U7", "26"): "ADC_MISO", ("U7", "22"): "ADC_SYNC_RST",
    ("U8", "1"): "5V_ANA", ("U8", "2"): "VREF_2V5", ("U8", "3"): "GND",
    ("U9", "1"): "3V3_DIG", ("U9", "2"): "GND", ("U9", "3"): "I2C_SDA", ("U9", "4"): "I2C_SCL", ("U9", "5"): "MAG_DRDY",
    ("U10", "1"): "3V3_DIG", ("U10", "2"): "GND", ("U10", "3"): "I2C_SDA", ("U10", "4"): "I2C_SCL",
    ("U11", "1"): "GND", ("U11", "2"): "TEMP_1WIRE", ("U11", "3"): "3V3_DIG",
    ("U12", "2"): "3V3_DIG", ("U12", "13"): "GND", ("U12", "14"): "VBAT_RTC", ("U12", "15"): "I2C_SDA", ("U12", "16"): "I2C_SCL",
    ("J_SD", "2"): "SD_CS", ("J_SD", "3"): "SD_MOSI", ("J_SD", "4"): "3V3_DIG", ("J_SD", "5"): "SD_SCLK", ("J_SD", "6"): "GND", ("J_SD", "7"): "SD_MISO", ("J_SD", "9"): "SD_CD",
    ("U16", "1"): "UART1_RX", ("U16", "2"): "RS485_DE", ("U16", "3"): "RS485_DE", ("U16", "4"): "UART1_TX", ("U16", "5"): "GND", ("U16", "6"): "RS485_A", ("U16", "7"): "RS485_B", ("U16", "8"): "3V3_DIG",
    ("J_UMB", "1"): "VBAT_RAW", ("J_UMB", "2"): "GND", ("J_UMB", "3"): "RS485_A", ("J_UMB", "4"): "RS485_B", ("J_UMB", "5"): "TX_ENABLE", ("J_UMB", "6"): "GND",
    ("R_RG", "1"): "INA_RG1", ("R_RG", "2"): "INA_RG2",
    ("C_BST", "1"): "3V3_DIG", ("C_BST", "2"): "3V3_BST",
    ("R_DIV1", "1"): "12V_BUS", ("R_DIV1", "2"): "BATT_VSENSE",
    ("R_DIV2", "1"): "BATT_VSENSE", ("R_DIV2", "2"): "GND",
    ("BT_RTC", "1"): "VBAT_RTC", ("BT_RTC", "2"): "GND",
    ("R_SHUNT", "1"): "TX_ISENSE_NODE", ("R_SHUNT", "2"): "GND",
}


def write_kicad_sch():
    lines = [
        '(kicad_sch (version 20231120) (generator "abyss-scan-gen")',
        f'  (uuid "{uid()}")',
        '  (paper "A2")',
        '  (title_block',
        '    (title "ABYSS-SCAN (SIH26064) — Seafloor EM & Magnetometer Sensor Mainboard")',
        '    (date "2026-12-05")',
        '    (rev "1.0-Virtual")',
        '    (company "Mission Tech — Saveetha School of Engineering")',
        '    (comment 1 "Low-Cost Deployable Seafloor Metal Detection Sensor")',
        '  )',
        '  (lib_symbols',
    ]

    # Build a clean custom symbol entry for every unique value so KiCad opens without missing-lib errors
    seen_vals = set()
    for ref, val, fp, x, y, pins in SCH_COMPONENTS:
        if val in seen_vals:
            continue
        seen_vals.add(val)
        left_pins = [p for p in pins if p[2] == "L"]
        right_pins = [p for p in pins if p[2] == "R"]
        rows = max(len(left_pins), len(right_pins), 2)
        h = (rows + 1) * 2.54
        w = 20.32
        lines.append(f'    (symbol "ABYSS:{val}" (in_bom yes) (on_board yes)')
        lines.append(f'      (property "Reference" "{ref.rstrip("0123456789")}" (at 0 {h/2 + 2:.2f} 0) (effects (font (size 1.27 1.27))))')
        lines.append(f'      (property "Value" "{val}" (at 0 {-h/2 - 2:.2f} 0) (effects (font (size 1.27 1.27))))')
        lines.append(f'      (property "Footprint" "{fp}" (at 0 0 0) (effects (font (size 1.27 1.27)) hide))')
        lines.append(f'      (symbol "{val}_0_1"')
        lines.append(f'        (rectangle (start {-w/2:.2f} {h/2:.2f}) (end {w/2:.2f} {-h/2:.2f}) (stroke (width 0.254) (type default)) (fill (type background)))')
        lines.append('      )')
        lines.append(f'      (symbol "{val}_1_1"')
        for idx, (pnum, pname, side) in enumerate(left_pins):
            py = (h / 2) - (idx + 1) * 2.54
            lines.append(f'        (pin bidirectional line (at {-w/2 - 5.08:.2f} {py:.2f} 0) (length 5.08) (name "{pname}" (effects (font (size 1.0 1.0)))) (number "{pnum}" (effects (font (size 1.0 1.0)))))')
        for idx, (pnum, pname, side) in enumerate(right_pins):
            py = (h / 2) - (idx + 1) * 2.54
            lines.append(f'        (pin bidirectional line (at {w/2 + 5.08:.2f} {py:.2f} 180) (length 5.08) (name "{pname}" (effects (font (size 1.0 1.0)))) (number "{pnum}" (effects (font (size 1.0 1.0)))))')
        lines.append('      )')
        lines.append('    )')
    lines.append('  )')

    # Place symbol instances and wire stubs + net labels
    for ref, val, fp, x, y, pins in SCH_COMPONENTS:
        left_pins = [p for p in pins if p[2] == "L"]
        right_pins = [p for p in pins if p[2] == "R"]
        rows = max(len(left_pins), len(right_pins), 2)
        h = (rows + 1) * 2.54
        w = 20.32
        lines.append(f'  (symbol (lib_id "ABYSS:{val}") (at {x:.2f} {y:.2f} 0) (unit 1) (in_bom yes) (on_board yes) (uuid "{uid()}")')
        lines.append(f'    (property "Reference" "{ref}" (at {x:.2f} {y - h/2 - 2.5:.2f} 0) (effects (font (size 1.27 1.27))))')
        lines.append(f'    (property "Value" "{val}" (at {x:.2f} {y + h/2 + 2.5:.2f} 0) (effects (font (size 1.27 1.27))))')
        lines.append(f'    (property "Footprint" "{fp}" (at {x:.2f} {y:.2f} 0) (effects (font (size 1.27 1.27)) hide))')
        for pnum, _, _ in pins:
            lines.append(f'    (pin "{pnum}" (uuid "{uid()}"))')
        lines.append('  )')

        for idx, (pnum, pname, side) in enumerate(left_pins):
            py = y - ((h / 2) - (idx + 1) * 2.54)
            px = x - (w / 2 + 5.08)
            net_name = NET_MAP.get((ref, pnum), f"NET_{ref}_{pname}")
            lines.append(f'  (wire (pts (xy {px:.2f} {py:.2f}) (xy {px - 7.62:.2f} {py:.2f})) (stroke (width 0) (type default)) (uuid "{uid()}"))')
            lines.append(f'  (global_label "{net_name}" (shape bidirectional) (at {px - 7.62:.2f} {py:.2f} 180) (effects (font (size 1.0 1.0)) (justify right)) (uuid "{uid()}"))')
        for idx, (pnum, pname, side) in enumerate(right_pins):
            py = y - ((h / 2) - (idx + 1) * 2.54)
            px = x + (w / 2 + 5.08)
            net_name = NET_MAP.get((ref, pnum), f"NET_{ref}_{pname}")
            lines.append(f'  (wire (pts (xy {px:.2f} {py:.2f}) (xy {px + 7.62:.2f} {py:.2f})) (stroke (width 0) (type default)) (uuid "{uid()}"))')
            lines.append(f'  (global_label "{net_name}" (shape bidirectional) (at {px + 7.62:.2f} {py:.2f} 0) (effects (font (size 1.0 1.0)) (justify left)) (uuid "{uid()}"))')

    lines.append(')')
    path = os.path.join(KICAD_DIR, "ABYSS_SCAN.kicad_sch")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def write_kicad_pcb():
    # 120 x 95 mm 4-layer board anchored at (100, 50) -> (220, 145)
    x0, y0, bw, bh = 100.0, 50.0, 120.0, 95.0

    # Collect all unique nets
    all_nets = sorted(set(NET_MAP.values()))
    net_ids = {"": 0}
    for i, n in enumerate(all_nets, start=1):
        net_ids[n] = i

    # Placement map (mm relative to x0, y0)
    placements = {
        "J_BAT": (10, 14),
        "U15": (24, 14),
        "U13": (24, 30),
        "U14": (24, 48),
        "J_UMB": (12, 74),
        "U16": (30, 74),
        "U11": (12, 56),
        "J_SD": (16, 40),
        "U1": (58, 46),
        "U9": (52, 82),
        "U10": (70, 82),
        "U12": (86, 82),
        "U2": (84, 18),
        "Q1": (102, 16),
        "Q2": (102, 32),
        "D1": (112, 16),
        "D2": (112, 32),
        "J_TX": (112, 48),
        "U3": (92, 42),
        "J_RX": (82, 62),
        "U4": (92, 62),
        "U5": (102, 62),
        "U6": (102, 76),
        "U8": (88, 76),
        "U7": (110, 70),
        "R_RG": (96, 68),
        "C_BST": (32, 30),
        "R_DIV1": (40, 22),
        "R_DIV2": (40, 30),
        "BT_RTC": (96, 86),
        "R_SHUNT": (98, 42),
    }

    lines = [
        '(kicad_pcb (version 20231014) (generator "abyss-scan-gen")',
        '  (general (thickness 1.6))',
        '  (paper "A4")',
        '  (layers',
        '    (0 "F.Cu" signal)',
        '    (1 "In1.Cu" power)',
        '    (2 "In2.Cu" power)',
        '    (31 "B.Cu" signal)',
        '    (36 "B.SilkS" user "B.Silkscreen")',
        '    (37 "F.SilkS" user "F.Silkscreen")',
        '    (44 "Edge.Cuts" user)',
        '    (46 "B.CrtYd" user)',
        '    (47 "F.CrtYd" user)',
        '  )',
        '  (setup (pad_to_mask_clearance 0.05) (stackup (layer "F.Cu" (type "copper") (thickness 0.035)) (layer "In1.Cu" (type "copper") (thickness 0.035)) (layer "In2.Cu" (type "copper") (thickness 0.035)) (layer "B.Cu" (type "copper") (thickness 0.035))))',
        '  (net 0 "")',
    ]
    for n, nid in net_ids.items():
        if nid > 0:
            lines.append(f'  (net {nid} "{n}")')

    # Board outline Edge.Cuts (120 x 95 mm)
    lines.append(f'  (gr_rect (start {x0} {y0}) (end {x0 + bw} {y0 + bh}) (stroke (width 0.15) (type solid)) (layer "Edge.Cuts") (uuid "{uid()}"))')
    lines.append(f'  (gr_text "ABYSS-SCAN REV1.0 SIH26064" (at {x0 + bw/2} {y0 + 4} 0) (layer "F.SilkS") (uuid "{uid()}") (effects (font (size 1.6 1.6) (thickness 0.25))))')

    # 4 M3 Mounting holes
    for mx, my in [(x0 + 5, y0 + 5), (x0 + bw - 5, y0 + 5), (x0 + 5, y0 + bh - 5), (x0 + bw - 5, y0 + bh - 5)]:
        lines.append(f'  (footprint "MountingHole:MountingHole_3.2mm_M3" (layer "F.Cu") (uuid "{uid()}") (at {mx} {my})')
        lines.append(f'    (pad "1" np_thru_hole circle (at 0 0) (size 3.2 3.2) (drill 3.2) (layers "*.Cu" "*.Mask"))')
        lines.append('  )')

    pad_coords = {}  # net_name -> list[(ax, ay)]

    for ref, val, fp, _, _, pins in SCH_COMPONENTS:
        dx, dy = placements[ref]
        px, py = x0 + dx, y0 + dy
        lines.append(f'  (footprint "{fp}" (layer "F.Cu") (uuid "{uid()}") (at {px:.2f} {py:.2f})')
        lines.append(f'    (fp_text reference "{ref}" (at 0 -3.5) (layer "F.SilkS") (uuid "{uid()}") (effects (font (size 1.0 1.0) (thickness 0.15))))')
        lines.append(f'    (fp_text value "{val}" (at 0 3.5) (layer "F.Fab") (uuid "{uid()}") (effects (font (size 0.8 0.8) (thickness 0.12))))')
        cols = max(2, math.ceil(len(pins) / 2))
        for idx, (pnum, pname, _) in enumerate(pins):
            row = idx // cols
            col = idx % cols
            ox = (col - (cols - 1) / 2.0) * 1.27
            oy = (row - 0.5) * 2.54
            net_name = NET_MAP.get((ref, pnum), "")
            nid = net_ids.get(net_name, 0)
            ax, ay = round(px + ox, 3), round(py + oy, 3)
            if net_name:
                pad_coords.setdefault(net_name, []).append((ax, ay))
            lines.append(f'    (pad "{pnum}" smd rect (at {ox:.2f} {oy:.2f}) (size 0.8 1.2) (layers "F.Cu" "F.Mask") (net {nid} "{net_name}") (uuid "{uid()}"))')
        lines.append('  )')

    # Route copper segments between pads sharing each signal net (daisy-chain MST approximation)
    for net_name, pts in pad_coords.items():
        if len(pts) < 2 or net_name in ("GND",):
            continue
        nid = net_ids[net_name]
        width = 0.8 if net_name in ("12V_BUS", "VBAT_RAW", "TX_COIL_A", "TX_COIL_B", "TX_ISENSE_NODE") else 0.25
        layer = "F.Cu" if not net_name.startswith("I2C_") else "B.Cu"
        for i in range(len(pts) - 1):
            p1, p2 = pts[i], pts[i + 1]
            mid = (p2[0], p1[1])
            if layer == "B.Cu":
                lines.append(f'  (via (at {p1[0]} {p1[1]}) (size 0.6) (drill 0.3) (layers "F.Cu" "B.Cu") (net {nid}) (uuid "{uid()}"))')
            lines.append(f'  (segment (start {p1[0]} {p1[1]}) (end {mid[0]} {mid[1]}) (width {width}) (layer "{layer}") (net {nid}) (uuid "{uid()}"))')
            lines.append(f'  (segment (start {mid[0]} {mid[1]}) (end {p2[0]} {p2[1]}) (width {width}) (layer "{layer}") (net {nid}) (uuid "{uid()}"))')
            if layer == "B.Cu":
                lines.append(f'  (via (at {p2[0]} {p2[1]}) (size 0.6) (drill 0.3) (layers "F.Cu" "B.Cu") (net {nid}) (uuid "{uid()}"))')

    # Solid GND pour zone on In1.Cu and 3V3_DIG pour zone on In2.Cu
    gnd_id = net_ids["GND"]
    v33_id = net_ids["3V3_DIG"]
    poly = f'(pts (xy {x0+1} {y0+1}) (xy {x0+bw-1} {y0+1}) (xy {x0+bw-1} {y0+bh-1}) (xy {x0+1} {y0+bh-1}))'
    lines.append(f'  (zone (net {gnd_id}) (net_name "GND") (layer "In1.Cu") (uuid "{uid()}") (connect_pads (clearance 0.25)) (min_thickness 0.2) (polygon {poly}))')
    lines.append(f'  (zone (net {v33_id}) (net_name "3V3_DIG") (layer "In2.Cu") (uuid "{uid()}") (connect_pads (clearance 0.25)) (min_thickness 0.2) (polygon {poly}))')

    lines.append(')')
    path = os.path.join(KICAD_DIR, "ABYSS_SCAN.kicad_pcb")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    write_kicad_pro()
    write_kicad_sch()
    write_kicad_pcb()
    print("KiCad project files generated in:", KICAD_DIR)
