import type { ProblemStatement } from '@/types';

const DOMAIN = {
  domainId: 'iot' as const,
  domainCode: 'IOT' as const,
  domainName: 'IoT & Smart Automation',
};

export const IOT_PROBLEM_STATEMENTS: readonly ProblemStatement[] = [
  {
    ...DOMAIN,
    id: 'UDB27-IOT-001',
    title: 'Smart Classroom Occupancy & Energy Saver',
    description:
      'Lights, fans, and projectors frequently stay powered inside empty lecture halls and labs between classes, wasting substantial campus electricity and shortening equipment life.',
    objective:
      'Build an automated room-monitoring node that detects real occupancy, distinguishes brief walk-throughs from active classes, and safely switches lighting or fans off while reporting savings.',
    suggestedTech: ['ESP32', 'mmWave / PIR', 'MQTT', 'Dashboard'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-002',
    title: 'Overhead Tank Water-Level & Dry-Run Controller',
    description:
      'Hostels and residential apartments waste thousands of liters daily through tank overflows, while pumps running dry burn out motors and interrupt morning water supply.',
    objective:
      'Design a rugged automated water-management controller that tracks tank levels continuously, prevents overflow and dry-run faults, and notifies caretakers of abnormal fill times.',
    suggestedTech: ['Ultrasonic Sensor', 'ESP32', 'Relay Module'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-003',
    title: 'Campus Indoor Air Quality & Ventilation Monitor',
    description:
      'Crowded exam halls and enclosed computer labs experience elevated CO₂, heat, and dust levels that quietly reduce student focus and worsen respiratory discomfort.',
    objective:
      'Create a low-cost multi-sensor air-quality station tracking CO₂, PM2.5, temperature, and humidity, alerting administrators when fresh-air ventilation is needed and logging historical trends.',
    suggestedTech: ['PM2.5 Sensor', 'SCD40', 'ESP32', 'InfluxDB'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-004',
    title: 'Pipeline Leak & Abnormal Flow Detection Node',
    description:
      'Concealed underground and wall-mounted supply pipes leak continuously for weeks before visible seepage appears, driving water loss and structural dampness.',
    objective:
      'Develop a flow-comparison monitoring system that detects subtle discrepancies between main inlet and branch meters, identifies continuous midnight trickle leaks, and dispatches pinpointed alerts.',
    suggestedTech: ['Flow Sensors', 'LoRa / Wi-Fi', 'Python'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-005',
    title: 'Smart Solar Panel Dust & Efficiency Monitor',
    description:
      'Dust accumulation, bird droppings, and partial shading silently drop rooftop solar array output by 15–30%, yet maintenance staff clean panels on rigid guesses rather than measured loss.',
    objective:
      'Build an IoT telemetry node comparing panel irradiance, surface temperature, and actual power output to flag underperforming strings and schedule targeted water-saving cleaning.',
    suggestedTech: ['INA219', 'ESP32', 'Telemetry Dashboard'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-006',
    title: 'Smart Campus Streetlight Fault & Dimming System',
    description:
      'Campus and town streetlights burn at full brightness through deserted late-night hours and often remain unfixed for weeks when individual lamps fail.',
    objective:
      'Design a networked lighting controller that adjusts brightness dynamically based on ambient light and motion presence while automatically flagging blown bulbs or power-line faults.',
    suggestedTech: ['LDR', 'Current Sensor', 'LoRaWAN / ESP32'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-007',
    title: 'Cold-Chain Storage Temperature Excursion Logger',
    description:
      'Vaccines, dairy goods, and perishable produce spoil rapidly if refrigeration fails briefly during transit or power outages, yet paper temperature sheets fail to capture real-time excursions.',
    objective:
      'Build a battery-backed IoT logger that records temperature and door-open duration locally during offline stretches, syncs tamper-evident logs automatically, and alerts supervisors instantly on threshold breaches.',
    suggestedTech: ['DS18B20', 'BLE / GSM', 'MicroSD Fallback'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-008',
    title: 'Smart Bin Fill-Level & Route Optimization System',
    description:
      'Campus and municipal waste trucks collect half-empty bins while overflowing hotspots near canteens attract pests and create hygiene issues.',
    objective:
      'Create low-power ultrasonic bin-level monitors paired with a route dashboard that prioritizes full bins, estimates fill rates before events, and minimizes redundant pickup trips.',
    suggestedTech: ['Ultrasonic Sensor', 'LoRa', 'Mapping UI'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-009',
    title: 'Vibration-Based Motor Predictive Maintenance Sensor',
    description:
      'Water pumps, HVAC blowers, and workshop machines often fail unexpectedly from worn bearings or imbalance, forcing costly emergency shutdowns.',
    objective:
      'Develop a clip-on vibration and temperature monitoring node that establishes a normal baseline signature and alerts technicians early when anomalous harmonics indicate impending wear.',
    suggestedTech: ['MPU6050', 'ESP32', 'FFT Analysis'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-010',
    title: 'Automated Gas Leak & Kitchen Safety Cutoff',
    description:
      'LPG leaks in hostel pantries, laboratories, and homes pose severe fire hazards when occupants are asleep or away during slow regulator leaks.',
    objective:
      'Design a safety node combining gas sensing, ambient smoke checks, local buzzer alerts, remote notification, and safe automatic exhaust activation or simulated valve cutoff.',
    suggestedTech: ['MQ-6 / Gas Sensor', 'ESP32', 'Relay'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-011',
    title: 'Real-Time Smart Parking Slot Availability Tracker',
    description:
      'Students, visitors, and event guests circle crowded campus parking lots searching for open spaces, causing bottlenecks near entry gates during peak hours.',
    objective:
      'Build a low-cost bay-occupancy sensing solution that displays live free-slot counts by zone on a mobile-friendly web map and guides incoming vehicles to open rows.',
    suggestedTech: ['Ultrasonic / IR', 'MQTT', 'React'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-012',
    title: 'Noise-Level & Quiet-Zone Compliance Monitor',
    description:
      'Libraries, study halls, and hospital corridors frequently exceed comfortable acoustic levels during shift changes or group discussions without gentle, timely feedback.',
    objective:
      'Create a privacy-preserving sound-pressure monitoring unit (measuring decibels only, never recording audio) that triggers subtle visual indicators and logs peak noise trends by hour.',
    suggestedTech: ['MEMS Mic (dB only)', 'ESP32', 'LED Matrix'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-013',
    title: 'Aquaculture Pond Water-Parameter Alert Station',
    description:
      'Aquaculture farmers across coastal Andhra Pradesh face severe stock losses when dissolved oxygen drops overnight or pH and salinity shift rapidly after heavy rain.',
    objective:
      'Develop a weather-resistant floating sensor station monitoring temperature, pH, turbidity, and simulated/real dissolved oxygen, automatically triggering aerator alerts when levels turn critical.',
    suggestedTech: ['pH / DO Probes', 'Solar Power', 'LoRa / GSM'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-014',
    title: 'Smart Electrical Feeder Phase-Fault & Load Monitor',
    description:
      'Voltage fluctuations, phase loss, and unbalanced loads damage sensitive college lab computers and servers before technicians even know which block is affected.',
    objective:
      'Build a non-invasive current and voltage telemetry unit that tracks per-phase load, identifies abnormal voltage sags or spikes, and logs outage durations for maintenance teams.',
    suggestedTech: ['CT Clamp', 'ZMPT101B', 'ESP32'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-015',
    title: 'Library Book-Return & Environment Preservation Node',
    description:
      'High coastal humidity and unmonitored temperature swings warp rare library books and encourage mold growth inside archival reading stacks.',
    objective:
      'Create a distributed microclimate monitoring solution for archival shelves with automated dehumidifier trigger rules and proactive mold-risk alerts based on dew-point thresholds.',
    suggestedTech: ['BME280', 'BLE Mesh / Wi-Fi', 'Dashboard'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-016',
    title: 'Elderly Fall-Detection & Emergency Alert Wearable',
    description:
      'Elderly residents living alone may be unable to reach a phone after a sudden slip or fainting episode, delaying critical medical help during the golden hour.',
    objective:
      'Design a lightweight wrist or pendant prototype using inertial sensors to distinguish true falls from normal sitting, trigger a cancelable countdown, and dispatch GPS-tagged alerts to caregivers.',
    suggestedTech: ['IMU Sensor', 'BLE / GSM', 'Edge Thresholding'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-017',
    title: 'Automated Rainwater Harvesting & First-Flush Diverter',
    description:
      'Many installed campus rainwater harvesting pits clog quickly or mix dusty first-rain runoff with clean storage tanks because there is no automated diverter monitoring.',
    objective:
      'Build a smart harvesting controller using rain and turbidity sensors to divert initial dirty runoff, monitor recharge-pit water levels, and alert staff when filter screens need clearing.',
    suggestedTech: ['Rain Sensor', 'Turbidity Sensor', 'ESP32'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-018',
    title: 'Smart Bus-Stop Arrival & Crowd Density Display',
    description:
      'Daily student commuters wait at crowded college bus bays with no visibility into actual shuttle arrival times or how many seats remain on approaching buses.',
    objective:
      'Develop a GPS-plus-boarding-count tracking prototype for campus shuttles that broadcasts live ETAs and approximate crowd levels to both mobile screens and stop displays.',
    suggestedTech: ['GPS Module', 'IR Counter', 'WebSockets'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-019',
    title: 'Storm-Drain Blockage & Flash-Flood Level Sensor',
    description:
      'Clogged roadside drains trap monsoon runoff and trigger sudden ankle-to-knee flooding within minutes, often before municipal crews spot the choked grate.',
    objective:
      'Create a low-power ultrasonic water-level and rate-of-rise node mounted safely above drain grates that flags rapid backup signatures indicative of downstream blockages.',
    suggestedTech: ['Waterproof Ultrasonic', 'LoRa', 'GIS Map'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-020',
    title: 'Smart Energy Sub-Metering & Idle-Power Audit Kit',
    description:
      'Computer labs and small workshops often overlook vampire standby loads left running across dozens of power strips overnight and on weekends.',
    objective:
      'Design a compact plug-level monitoring kit that profiles active versus standby wattage across lab benches, identifies wasteful idle devices, and summarizes weekly savings opportunities.',
    suggestedTech: ['PZEM-004T', 'ESP32', 'React Dashboard'],
    difficulty: 'Beginner',
  },
] as const;
