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
      'Lights, fans, and projectors frequently stay powered inside empty lecture halls and labs between classes, wasting substantial campus electricity and shortening equipment life. Caretakers cannot check every room continuously. The challenge is to build an automated room-monitoring node that distinguishes brief walk-throughs from real occupancy and safely switches lighting or fans off while reporting the savings.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-002',
    title: 'Overhead Tank Water-Level & Dry-Run Controller',
    description:
      'Hostels and residential apartments waste thousands of litres daily through tank overflows, while pumps that run dry burn out motors and interrupt morning water supply. Caretakers currently rely on guesswork and manual switches. The challenge is to design a rugged water-management controller that tracks tank levels continuously, prevents overflow and dry-run faults, and alerts caretakers to abnormal fill times.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-003',
    title: 'Campus Indoor Air Quality & Ventilation Monitor',
    description:
      'Crowded exam halls and enclosed computer labs build up elevated carbon dioxide, heat, and dust that quietly reduce student focus and worsen respiratory discomfort. Nobody notices until the room is already stuffy. The challenge is to create a low-cost multi-sensor air-quality station that tracks CO₂, PM2.5, temperature, and humidity, alerts administrators when ventilation is needed, and logs trends over time.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-004',
    title: 'Pipeline Leak & Abnormal Flow Detection Node',
    description:
      'Concealed underground and wall-mounted supply pipes can leak continuously for weeks before visible seepage appears, driving water loss and structural dampness. The challenge is to develop a flow-comparison monitoring system that detects subtle discrepancies between main inlet and branch meters, identifies continuous midnight trickle leaks, and dispatches pinpointed alerts to maintenance staff.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-005',
    title: 'Smart Solar Panel Dust & Efficiency Monitor',
    description:
      'Dust accumulation, bird droppings, and partial shading silently cut rooftop solar output by 15–30%, yet maintenance staff clean panels on fixed guesses rather than measured loss. The challenge is to build a monitoring node that tracks output against expected yield and environmental conditions, estimates dust-related loss, and tells staff exactly when cleaning is worth the effort.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-006',
    title: 'Smart Campus Streetlight Fault & Dimming System',
    description:
      'Campus and town streetlights burn at full brightness through deserted late-night hours, and individual failed lamps often stay unfixed for weeks because nobody reports them. The challenge is to design a smart streetlight system that detects lamp faults automatically, reports their location, and dims lights during low-traffic hours to save energy.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-007',
    title: 'Cold-Chain Storage Temperature Excursion Logger',
    description:
      'Vaccines, dairy goods, and perishable produce spoil rapidly if refrigeration fails briefly during transit or a power outage, yet paper temperature sheets cannot capture real-time excursions. The challenge is to build a logger that records temperature continuously, detects out-of-range excursions immediately, and raises alerts before stock is lost.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-008',
    title: 'Smart Bin Fill-Level & Route Optimization System',
    description:
      'Waste trucks often collect half-empty bins while overflowing hotspots near canteens attract pests and create hygiene problems. The challenge is to design a smart bin fill-level system that senses how full each bin is, reports it to a central view, and helps route trucks to the bins that actually need collection first.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-009',
    title: 'Vibration-Based Motor Predictive Maintenance Sensor',
    description:
      'Water pumps, HVAC blowers, and workshop machines often fail unexpectedly from worn bearings or imbalance, forcing costly emergency shutdowns and repairs. The challenge is to build a vibration-based predictive maintenance sensor that learns each machine\'s normal vibration signature and raises early warnings when it begins to drift.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-010',
    title: 'Automated Gas Leak & Kitchen Safety Cutoff',
    description:
      'LPG leaks in hostel pantries, laboratories, and homes pose severe fire hazards, especially when occupants are asleep or away and a slow regulator leak goes unnoticed. The challenge is to build an automated gas-leak detector that senses a dangerous concentration, sounds a local alarm, and triggers a safety cutoff and remote notification.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-011',
    title: 'Real-Time Smart Parking Slot Availability Tracker',
    description:
      'Students, visitors, and event guests circle crowded campus parking lots looking for open spaces, causing bottlenecks near entry gates at peak hours. The challenge is to build a real-time parking tracker that senses which slots are occupied and displays availability at the entrance or in an app so drivers go straight to a free space.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-012',
    title: 'Noise-Level & Quiet-Zone Compliance Monitor',
    description:
      'Libraries, study halls, and hospital corridors frequently exceed comfortable noise levels during shift changes or group discussions, with no gentle, timely feedback to quiet things down. The challenge is to build a noise-level monitor that measures sound in real time, shows a calm visual indicator when a quiet zone is exceeded, and logs patterns for administrators.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-013',
    title: 'Aquaculture Pond Water-Parameter Alert Station',
    description:
      'Aquaculture farmers across coastal Andhra Pradesh suffer severe stock losses when dissolved oxygen drops overnight or pH and salinity shift rapidly after heavy rain. The challenge is to create a pond alert station that continuously tracks key water parameters and sends early warnings to farmers before conditions become lethal for the fish.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-014',
    title: 'Smart Electrical Feeder Phase-Fault & Load Monitor',
    description:
      'Voltage fluctuations, phase loss, and unbalanced loads can damage sensitive college lab computers and servers before technicians even know which block is affected. The challenge is to design a feeder monitor that detects phase faults and load imbalances in real time and alerts the maintenance team with the exact location of the problem.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-015',
    title: 'Library Book-Return & Environment Preservation Node',
    description:
      'High coastal humidity and unmonitored temperature swings warp rare library books and encourage mould growth inside archival stacks. The challenge is to build a compact environment node that tracks temperature and humidity around shelving, logs trends, and alerts librarians before conditions reach damaging levels.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-016',
    title: 'Elderly Fall-Detection & Emergency Alert Wearable',
    description:
      'Elderly residents living alone may be unable to reach a phone after a sudden slip or fainting episode, delaying critical medical help during the golden hour. The challenge is to build a wearable fall-detection device that recognises a fall, confirms whether the wearer is okay, and automatically alerts a family member or emergency contact.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-017',
    title: 'Automated Rainwater Harvesting & First-Flush Diverter',
    description:
      'Many campus rainwater harvesting pits clog quickly or mix dusty first-rain runoff with clean storage tanks because there is no automated diverter monitoring. The challenge is to build a harvesting controller that measures rainfall and tank level, automatically diverts the dirty first flush, and alerts staff when maintenance is needed.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-018',
    title: 'Smart Bus-Stop Arrival & Crowd Density Display',
    description:
      'Daily student commuters wait at crowded college bus bays with no visibility into actual shuttle arrival times or how many seats remain on approaching buses. The challenge is to build a smart bus-stop display that estimates arrival times, shows live crowd density, and helps students plan their commute instead of guessing.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-019',
    title: 'Storm-Drain Blockage & Flash-Flood Level Sensor',
    description:
      'Clogged roadside drains trap monsoon runoff and trigger sudden ankle-to-knee flooding within minutes, often before municipal crews spot the choked grate. The challenge is to design a storm-drain sensor that detects blockage and rising water levels and alerts the local team with the exact drain location.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-IOT-020',
    title: 'Smart Energy Sub-Metering & Idle-Power Audit Kit',
    description:
      'Computer labs and small workshops overlook standby power drawn by dozens of devices and power strips left running overnight and on weekends. The challenge is to build an energy sub-metering kit that measures consumption per circuit, identifies idle standby loads, and produces an audit that shows where energy is being wasted.',
  },
] as const;
