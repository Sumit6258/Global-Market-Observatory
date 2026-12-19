import { K } from './sec-sources'

// The single source of truth for the technology ecosystem. Nothing here is market data.
// Every entity and relationship names a source. Roles and relationships with a check were confirmed against the source it names, on its date.
export const REVIEWED_ON = '2026-11-13'
export const CHECKED_ON = '2026-11-22'

export type Part = 'core' | 'enabling' | 'adjacent'
export interface Check { url: string; note: string; date: string }
export interface Layer { n: number; name: string; summary: string }
export interface Category { id: string; layer: number; name: string; def: string }
export interface Membership { layer: number; cat: string; part: Part; uncertain?: boolean; check?: Check }
export interface Entity { id: string; name: string; country: string; status: 'public' | 'private'; ticker?: string; research?: string; desc: string; memberships: Membership[]; sources: string[]; lastReviewed: string }
export type RelKind = 'commercial' | 'integration' | 'competitive'
export interface Relation { from: string; to: string; kind: RelKind; type: string; text: string; sources: string[]; check?: Check }
export interface LayerLink { from: number; to: number; text: string }

export const PART_TEXT: Record<Part, string> = {
  core: 'Core participant: operates directly in this category.',
  enabling: 'Enabling participant: supplies products or infrastructure this category depends on.',
  adjacent: 'Adjacent participant: takes part in or benefits from this category without being a central provider.',
}
export const KIND_LABEL: Record<RelKind, string> = { commercial: 'Commercial relationship', integration: 'Product or platform integration', competitive: 'Competitor' }

export const LAYERS: Layer[] = [
  { n: 1, name: 'Semiconductors and hardware', summary: 'Companies that design, manufacture and equip the production of chips and memory. Every other layer depends on this one.' },
  { n: 2, name: 'Computing and AI infrastructure', summary: 'Accelerators, servers, networking, and the data centres, power and cooling that house them. This layer turns chips into usable capacity.' },
  { n: 3, name: 'Cloud computing and platforms', summary: 'Providers that rent computing, storage and data platforms over the internet, and the platforms built on top of them.' },
  { n: 4, name: 'AI models and research', summary: 'Organisations that research, train and operate foundation models. Private organisations appear for context only.' },
  { n: 5, name: 'AI applications and enterprise software', summary: 'Software that applies AI to work: productivity, security, analytics, automation and enterprise applications.' },
  { n: 6, name: 'Technology services and IT consulting', summary: 'Firms that implement, integrate and run technology for enterprises. Several Indian companies in this registry sit here.' },
  { n: 7, name: 'Robotics, automation and autonomous systems', summary: 'Machines and software that sense and act in the physical world, from factory robots to vehicles.' },
]

// General dependencies between layers. These are industry structure, not claims about any company pair.
export const LAYER_LINKS: LayerLink[] = [
  { from: 1, to: 2, text: 'Processors, memory and networking chips become the accelerators, servers and switches inside data centres.' },
  { from: 2, to: 3, text: 'Cloud providers rent out computing built from servers, networking and data-centre capacity.' },
  { from: 3, to: 4, text: 'Large models are trained and served on accelerator and cloud capacity.' },
  { from: 4, to: 5, text: 'Applications and enterprise software are built on, or integrate, models.' },
  { from: 5, to: 6, text: 'Services firms implement and customise platforms and AI tools for enterprises.' },
  { from: 1, to: 7, text: 'Robotics and automation rely on processors, sensors and software, and increasingly on AI models.' },
]

const c = (layer: number, id: string, name: string, def: string): Category => ({ id, layer, name, def })
export const CATEGORIES: Category[] = [
  c(1, 'gpu', 'GPU manufacturers', 'Design graphics processors, the main chips for training and running AI models.'),
  c(1, 'cpu', 'CPU manufacturers', 'Design the general-purpose processors that run operating systems and software.'),
  c(1, 'design', 'Semiconductor designers', 'Design chips, often without owning factories.'),
  c(1, 'foundry', 'Chip foundries', 'Manufacture chips designed by other companies.'),
  c(1, 'equip', 'Semiconductor equipment', 'Make the machines used to fabricate, inspect and test chips.'),
  c(1, 'memory', 'Memory manufacturers', 'Make DRAM, NAND and high-bandwidth memory that sit beside processors.'),
  c(1, 'storage', 'Storage technology', 'Make drives and media that keep data when power is off.'),
  c(1, 'pack', 'Chip packaging and testing', 'Assemble, package and test finished chips.'),
  c(1, 'parts', 'Electronic components', 'Make the passive and discrete parts and boards that chips are mounted on.'),
  c(2, 'accel', 'AI accelerators', 'Chips and systems built to speed up AI training and inference.'),
  c(2, 'hpc', 'High-performance computing', 'Systems for large scientific and engineering workloads.'),
  c(2, 'dc', 'Data centres', 'Facilities that house, power and connect computing equipment.'),
  c(2, 'server', 'Server infrastructure', 'Build the servers and racks that run workloads.'),
  c(2, 'net', 'Networking', 'Switches, routers and links that connect machines inside and between data centres.'),
  c(2, 'ent', 'Enterprise hardware', 'Computing and networking equipment sold to businesses.'),
  c(2, 'stor', 'Storage systems', 'Arrays and appliances that store enterprise data.'),
  c(2, 'power', 'Cooling and power infrastructure', 'Power distribution and cooling that keep data centres running.'),
  c(3, 'iaas', 'Infrastructure as a Service', 'Rent virtual machines, storage and networking on demand.'),
  c(3, 'paas', 'Platform as a Service', 'Rent managed platforms for building and running applications.'),
  c(3, 'ecloud', 'Enterprise cloud', 'Cloud and hybrid platforms aimed at large organisations.'),
  c(3, 'cdb', 'Cloud databases', 'Managed database services delivered over the cloud.'),
  c(3, 'cstor', 'Cloud storage', 'Object, file and block storage delivered over the cloud.'),
  c(3, 'dplat', 'Data platforms', 'Platforms that store, process and share analytical data.'),
  c(3, 'cnet', 'Cloud networking', 'Network, edge and content-delivery services delivered over the cloud.'),
  c(4, 'fm', 'Foundation models', 'Large general-purpose models that are adapted to many tasks.'),
  c(4, 'llm', 'Large language models', 'Models trained on text to understand and generate language.'),
  c(4, 'mm', 'Multimodal AI', 'Models that handle text, images, audio or video together.'),
  c(4, 'research', 'AI research', 'Fundamental and applied research that advances AI methods.'),
  c(4, 'train', 'Model training', 'Building models by training them on large datasets.'),
  c(4, 'infer', 'Model inference', 'Running trained models to answer requests.'),
  c(4, 'oss', 'Open-source AI ecosystems', 'Models and tools released with open weights or open code.'),
  c(5, 'eai', 'Enterprise AI', 'AI platforms and agents built for business use.'),
  c(5, 'prod', 'AI productivity tools', 'AI assistants inside everyday work software.'),
  c(5, 'dev', 'Developer tools', 'Tools for writing, testing and running software.'),
  c(5, 'sec', 'AI security', 'Security software that uses AI or protects AI systems.'),
  c(5, 'anal', 'AI analytics', 'Analytics and monitoring software that uses AI.'),
  c(5, 'bauto', 'Business automation', 'Software that automates business workflows.'),
  c(5, 'cs', 'Customer-service AI', 'AI for customer support and engagement.'),
  c(5, 'apps', 'AI-powered applications', 'Consumer and professional applications built around AI.'),
  c(5, 'esw', 'Enterprise software', 'Business applications and platforms sold to organisations.'),
  c(6, 'consult', 'IT consulting', 'Advise organisations on technology strategy and change.'),
  c(6, 'swdev', 'Software development', 'Build custom software for clients.'),
  c(6, 'outsrc', 'IT outsourcing', 'Run client technology operations under long-term contracts.'),
  c(6, 'dx', 'Digital transformation', 'Modernise client processes and systems with digital technology.'),
  c(6, 'integ', 'Technology integration', 'Connect separate systems and vendors into working solutions.'),
  c(6, 'eng', 'Engineering services', 'Engineering and R&D services for product makers.'),
  c(6, 'eimpl', 'Enterprise implementation', 'Install and customise enterprise software platforms.'),
  c(6, 'cloudc', 'Cloud consulting', 'Plan and carry out moves to cloud platforms.'),
  c(6, 'aiimpl', 'AI implementation services', 'Put AI tools and models into client operations.'),
  c(7, 'irobot', 'Industrial robotics', 'Robots that perform manufacturing tasks.'),
  c(7, 'wauto', 'Warehouse automation', 'Systems that move and store goods automatically.'),
  c(7, 'auton', 'Autonomous systems', 'Machines that operate with limited human control.'),
  c(7, 'rsw', 'Robotics software', 'Software that controls, simulates or coordinates robots.'),
  c(7, 'mvis', 'Machine vision', 'Cameras and software that let machines inspect and guide work.'),
  c(7, 'iai', 'Industrial AI', 'AI applied to industrial operations and equipment.'),
  c(7, 'av', 'Autonomous vehicles', 'Vehicles and software that drive with little or no human input.'),
  c(7, 'pauto', 'Process automation', 'Control and software systems that automate industrial and business processes.'),
]

type M = [layer: number, cat: string, part: Part, uncertain?: true, check?: Check]
const ck = (url: string, note: string, date = CHECKED_ON): Check => ({ url, note, date })
// Pages read during the 2026-11-22 source check. Each claim was confirmed on the company's own page.
const GAUDI = 'https://intel.com/content/www/us/en/products/details/processors/ai-accelerators/gaudi3.html'
const PHI = 'https://azure.microsoft.com/en-us/blog/introducing-phi-3-redefining-whats-possible-with-slms/'
const NOVA = 'https://aws.amazon.com/about-aws/whats-new/2024/12/amazon-nova-foundation-models-bedrock'
const GRANITE = 'https://ibm.com/think/news/granite-foundation-models'
const MICRON_H200 = 'https://investors.micron.com/node/46656'
const MICRON_AMD = 'https://micron.gcs-web.com/node/48946'
const US = 'United States'
// Sify's Form 20-F for the fiscal year ended 2026-03-31 (filed 2026-06-26), Item 4, read on 2026-12-14.
const SIFY_20F = 'https://www.sec.gov/Archives/edgar/data/1094324/000155485526001437/sify-20260331.htm'
const sify = (note: string) => ck(SIFY_20F, note, '2026-12-14')

// A role checked against the company's own latest annual report (10-K or 20-F), read on 2026-12-15. The note names the section.
const DOCS: Record<string, string> = {
  NVDA: 'https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm',
  AMD: 'https://www.sec.gov/Archives/edgar/data/2488/000000248826000018/amd-20251227.htm',
  INTC: 'https://www.sec.gov/Archives/edgar/data/50863/000005086326000011/intc-20251227.htm',
  AVGO: 'https://www.sec.gov/Archives/edgar/data/1730168/000173016825000121/avgo-20251102.htm',
  CSCO: 'https://www.sec.gov/Archives/edgar/data/858877/000085887726000132/csco-20260725.htm',
  MSFT: 'https://www.sec.gov/Archives/edgar/data/789019/000119312526323660/msft-20260630.htm',
  AMZN: 'https://www.sec.gov/Archives/edgar/data/1018724/000101872426000004/amzn-20251231.htm',
  GOOGL: 'https://www.sec.gov/Archives/edgar/data/1652044/000165204426000018/goog-20251231.htm',
  ORCL: 'https://www.sec.gov/Archives/edgar/data/1341439/000119312526277521/orcl-20260531.htm',
  IBM: 'https://www.sec.gov/Archives/edgar/data/51143/000005114326000010/ibm-20251231.htm',
  CRM: 'https://www.sec.gov/Archives/edgar/data/1108524/000110852426000060/crm-20260131.htm',
  SNOW: 'https://www.sec.gov/Archives/edgar/data/1640147/000164014726000008/snow-20260131.htm',
  NET: 'https://www.sec.gov/Archives/edgar/data/1477333/000147733326000016/cloud-20251231.htm',
  META: 'https://www.sec.gov/Archives/edgar/data/1326801/000162828026003942/meta-20251231.htm',
  ADBE: 'https://www.sec.gov/Archives/edgar/data/796343/000079634326000003/adbe-20251128.htm',
  NOW: 'https://www.sec.gov/Archives/edgar/data/1373715/000137371526000007/now-20251231.htm',
  PLTR: 'https://www.sec.gov/Archives/edgar/data/1321655/000132165526000011/pltr-20251231.htm',
  DDOG: 'https://www.sec.gov/Archives/edgar/data/1561550/000162828026008819/ddog-20251231.htm',
  CRWD: 'https://www.sec.gov/Archives/edgar/data/1535527/000153552726000010/crwd-20260131.htm',
  MDB: 'https://www.sec.gov/Archives/edgar/data/1441816/000162828026016799/mdb-20260131.htm',
  INFY: 'https://www.sec.gov/Archives/edgar/data/1067491/000119312526270520/infy-20260331.htm',
  WIT: 'https://www.sec.gov/Archives/edgar/data/1123799/000119312526253514/wit-20260331.htm',
}
const k10 = (ticker: string, note: string) => ck(DOCS[ticker], note, '2026-12-15')
// Further roles checked on 2026-12-15 against each company's latest annual report (10-K, 20-F, or Samsung's Business Report).
const DOC2: Record<string, string> = {
  qualcomm: 'https://www.sec.gov/Archives/edgar/data/804328/000080432826000128/qcom-20260927.htm',
  micron: 'https://www.sec.gov/Archives/edgar/data/723125/000072312526000023/mu-20260903.htm',
  amat: 'https://www.sec.gov/Archives/edgar/data/6951/000162828026078645/amat-20261025.htm',
  asml: 'https://www.sec.gov/Archives/edgar/data/937966/000162828026011378/asml-20251231.htm',
  tsmc: 'https://www.sec.gov/Archives/edgar/data/1046179/000162828026025362/tsm-20251231.htm',
  samsung: 'https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2025_4Q_Interim_Report.pdf',
  dell: 'https://www.sec.gov/Archives/edgar/data/1571996/000157199626000008/dell-20260130.htm',
  smci: 'https://www.sec.gov/Archives/edgar/data/1375365/000137536526000022/smci-20260630.htm',
  arista: 'https://www.sec.gov/Archives/edgar/data/1596532/000159653226000013/anet-20251231.htm',
  vertiv: 'https://www.sec.gov/Archives/edgar/data/1674101/000167410126000008/vrt-20251231.htm',
  equinix: 'https://www.sec.gov/Archives/edgar/data/1101239/000110123926000032/eqix-20251231.htm',
  dlr: 'https://www.sec.gov/Archives/edgar/data/1297996/000110465926015365/dlr-20251231x10k.htm',
  uipath: 'https://www.sec.gov/Archives/edgar/data/1734722/000173472226000012/path-20260131.htm',
  intuit: 'https://www.sec.gov/Archives/edgar/data/896878/000089687826000037/intu-20260731.htm',
  rockwell: 'https://www.sec.gov/Archives/edgar/data/1024478/000102447826000048/rok-20260930.htm',
  teradyne: 'https://www.sec.gov/Archives/edgar/data/97210/000119312526059002/ter-20251231.htm',
  symbotic: 'https://www.sec.gov/Archives/edgar/data/1837240/000183724026000049/sym-20260926.htm',
  cognex: 'https://www.sec.gov/Archives/edgar/data/851205/000085120526000012/cgnx-20251231.htm',
  tesla: 'https://www.sec.gov/Archives/edgar/data/1318605/000162828026003952/tsla-20251231.htm',
}
const E = (id: string, name: string, country: string, status: 'public' | 'private', desc: string, m: M[], sources: string[], ticker?: string): Entity => ({
  id, name, country, status, desc, sources, ticker, research: ticker, lastReviewed: m.map(x => x[4]?.date).filter((d): d is string => !!d).sort().pop() ?? REVIEWED_ON,
  memberships: m.map(([layer, cat, part, uncertain, check]) => ({ layer, cat, part, ...(uncertain ? { uncertain } : {}), ...(check ? { check } : {}) })),
})
const pub = (id: string, name: string, country: string, desc: string, m: M[], url: string | string[], ticker?: string) => E(id, name, country, 'public', desc, m, Array.isArray(url) ? url : [url], ticker)

export const ENTITIES: Entity[] = [
  // Layer 1 and 2: hardware and infrastructure
  pub('nvidia', 'NVIDIA', US, 'Designs GPUs, AI accelerators, networking and the CUDA software platform; its chips are made by contract foundries.', [[1, 'gpu', 'core', undefined, k10('NVDA', '10-K, Item 1 (Business): NVIDIA builds its data-centre systems around GPUs it designs, alongside CPUs, NVLink switches and networking.')], [1, 'design', 'core', undefined, k10('NVDA', '10-K, Item 1 (Business): NVIDIA follows a fabless strategy, relying on partners for wafer fabrication, assembly, test and packaging.')], [2, 'accel', 'core', undefined, k10('NVDA', '10-K, Item 1 (Business): the Data Center platform accelerates AI, data processing and other compute-intensive workloads.')], [2, 'net', 'core', undefined, k10('NVDA', '10-K, Item 1 (Business): its networking offerings include NVLink interconnects and switches and InfiniBand and Ethernet platforms.')]], [K.NVDA, DOCS.NVDA], 'NVDA'),
  pub('amd', 'AMD', US, 'Designs x86 CPUs, GPUs and AI accelerators; its chips are made by contract foundries.', [[1, 'cpu', 'core', undefined, k10('AMD', '10-K, Item 1 (Business): AMD sells EPYC server processors and launched their fifth generation in 2025.')], [1, 'gpu', 'core', undefined, k10('AMD', '10-K, Item 1 (Business): AMD develops CPUs, APUs, GPUs and FPGAs with the software stacks that run them.')], [2, 'accel', 'core', undefined, k10('AMD', '10-K, Item 1 (Business): the AMD Instinct GPU family (MI300, MI350 and others) is designed for AI training and inference.')]], [K.AMD, DOCS.AMD], 'AMD'),
  pub('intel', 'Intel', US, 'Designs and manufactures x86 CPUs, sells Gaudi AI accelerators and runs a contract foundry business.', [[1, 'cpu', 'core', undefined, k10('INTC', '10-K, business overview: Intel released Core Ultra Series 3 processors in 2025 and sells Xeon processors.')], [1, 'foundry', 'core', undefined, k10('INTC', '10-K, business overview: the Intel Foundry segment offers semiconductor design and manufacturing services to external customers.')], [2, 'accel', 'core', undefined, ck(GAUDI, 'Intel’s own product page presents the Gaudi 3 AI accelerator.')]], [K.INTC, GAUDI, DOCS.INTC], 'INTC'),
  pub('broadcom', 'Broadcom', US, 'Designs semiconductors for networking and custom AI accelerators, and sells infrastructure software.', [[1, 'design', 'core', undefined, k10('AVGO', '10-K, Item 1 (Business): Broadcom designs, develops and supplies semiconductor and semiconductor-based solutions.')], [2, 'net', 'core', undefined, k10('AVGO', '10-K, Item 1 (Business): its semiconductor products provide networking connectivity within and across AI data centres.')], [5, 'esw', 'core', undefined, k10('AVGO', '10-K, Item 1 (Business): its infrastructure software includes Private Cloud, Mainframe, Cybersecurity and Enterprise Software portfolios.')]], [K.AVGO, DOCS.AVGO], 'AVGO'),
  pub('qualcomm', 'Qualcomm', US, 'Designs processors and wireless chips without owning factories, and licenses its patents.', [[1, 'design', 'core', undefined, ck(DOC2.qualcomm, '10-K, Item 1 (Business): QCT uses a fabless production model: Qualcomm does not own or operate the foundries that make its integrated circuits, apart from some RF products.', '2026-12-15')]], ['https://www.qualcomm.com/', DOC2.qualcomm]),
  pub('micron', 'Micron', US, 'Makes DRAM, NAND and high-bandwidth memory.', [[1, 'memory', 'core', undefined, ck(DOC2.micron, '10-K, Item 1 (Business): Micron’s products are based on its DRAM, NAND and NOR memory and storage technologies.', '2026-12-15')], [1, 'storage', 'core', undefined, ck(DOC2.micron, '10-K, Item 1 (Business): Micron sells solid state drives built from NAND, a controller and firmware.', '2026-12-15')], [2, 'accel', 'enabling', undefined, ck(MICRON_H200, 'Micron press release: its 24GB HBM3E memory is part of NVIDIA H200 Tensor Core GPUs, so it supplies a component AI accelerators depend on.', '2026-12-15')]], ['https://www.micron.com/', DOC2.micron, MICRON_H200]),
  pub('amat', 'Applied Materials', US, 'Makes equipment used to fabricate semiconductors.', [[1, 'equip', 'core', undefined, ck(DOC2.amat, '10-K, Item 1 (Business): the Semiconductor Systems segment designs, makes and sells equipment used to fabricate chips.', '2026-12-15')]], ['https://www.appliedmaterials.com/', DOC2.amat]),
  pub('asml', 'ASML', 'Netherlands', 'Makes the lithography systems chipmakers use to print circuits.', [[1, 'equip', 'core', undefined, ck(DOC2.asml, '20-F, Item 4.B (Business Overview, “At a glance”): ASML’s lithography systems are central to patterning microchips.', '2026-12-15')]], ['https://www.asml.com/', DOC2.asml]),
  pub('tsmc', 'TSMC', 'Taiwan', 'Manufactures chips designed by other companies and provides advanced packaging.', [[1, 'foundry', 'core', undefined, ck(DOC2.tsmc, '20-F, Item 4 (Information on the Company): as a foundry, TSMC manufactures chips to designs provided by its customers.', '2026-12-15')], [1, 'pack', 'core', undefined, ck(DOC2.tsmc, '20-F, Item 4 (Information on the Company): TSMC also offers 3DFabric advanced stacking and packaging services and testing services.', '2026-12-15')]], ['https://www.tsmc.com/', DOC2.tsmc]),
  pub('samsung', 'Samsung Electronics', 'South Korea', 'Makes memory chips, runs a foundry and sells consumer electronics.', [[1, 'memory', 'core', undefined, ck(DOC2.samsung, '2025 Business Report, Corporate Overview (DS Division): the Memory Business makes and sells DRAM and NAND.', '2026-12-15')], [1, 'foundry', 'core', undefined, ck(DOC2.samsung, '2025 Business Report, Businesses Overview (DS Division): the Foundry Business makes customised chips for fabless companies to their designs.', '2026-12-15')]], ['https://www.samsung.com/', DOC2.samsung]),
  pub('dell', 'Dell Technologies', US, 'Sells servers, storage and PCs, including servers built for AI workloads.', [[2, 'server', 'core', undefined, ck(DOC2.dell, '10-K, Item 1 (Business): Dell sells AI-optimised servers for training, fine-tuning and inference, alongside traditional servers.', '2026-12-15')], [2, 'ent', 'core', undefined, ck(DOC2.dell, '10-K, Item 1 (Business): its traditional server portfolio supports general-purpose and mission-critical business workloads.', '2026-12-15')], [2, 'stor', 'core', undefined, ck(DOC2.dell, '10-K, Item 1 (Business): its storage portfolio covers primary, unstructured and data-protection storage across several architectures.', '2026-12-15')]], ['https://www.dell.com/', DOC2.dell]),
  pub('smci', 'Super Micro Computer', US, 'Builds server and rack systems, including for AI workloads.', [[2, 'server', 'core', undefined, ck(DOC2.smci, '10-K, Item 1 (Business): Supermicro sells server and storage solutions to enterprise data centres and cloud service providers.', '2026-12-15')], [2, 'dc', 'enabling', undefined, ck(DOC2.smci, '10-K, Item 1 (Business): its Data Center Building Block Solutions deliver modular AI infrastructure, and it builds liquid-cooled rack-scale systems.', '2026-12-15')]], ['https://www.supermicro.com/', DOC2.smci]),
  pub('arista', 'Arista Networks', US, 'Sells high-speed Ethernet switches for data centres and cloud networks.', [[2, 'net', 'core', undefined, ck(DOC2.arista, '10-K, Item 1 (Business): Arista pioneered leaf-and-spine networking for cloud and data centres and leads in high-speed Ethernet switching.', '2026-12-15')]], ['https://www.arista.com/', DOC2.arista]),
  pub('cisco', 'Cisco', US, 'Sells networking, security and collaboration products.', [[2, 'net', 'core', undefined, k10('CSCO', '10-K, Item 1 (Business), products: the networking business covers campus and data-centre switching and routing.')], [2, 'ent', 'core', undefined, k10('CSCO', '10-K, Item 1 (Business), products: Cisco sells switching, routing, wireless and servers as hardware and software.')], [5, 'sec', 'core', undefined, k10('CSCO', '10-K, Item 1 (Business), products: Security is a product category of its own, including network security, identity, SASE and agentic security.')]], [K.CSCO, DOCS.CSCO], 'CSCO'),
  pub('vertiv', 'Vertiv', US, 'Makes power and cooling equipment for data centres.', [[2, 'power', 'core', undefined, ck(DOC2.vertiv, '10-K, Item 1 (Business): Vertiv delivers end-to-end power and cooling technologies.', '2026-12-15')], [2, 'dc', 'enabling', undefined, ck(DOC2.vertiv, '10-K, Item 1 (Business): it designs, makes and services critical digital infrastructure, mainly for data centres.', '2026-12-15')]], ['https://www.vertiv.com/', DOC2.vertiv]),
  pub('equinix', 'Equinix', US, 'Operates colocation data centres and interconnection services.', [[2, 'dc', 'core', undefined, ck(DOC2.equinix, '10-K, Item 1 (Business): Equinix runs carrier-neutral colocation data centres (IBX), about 280 worldwide.', '2026-12-15')]], ['https://www.equinix.com/', DOC2.equinix]),
  pub('dlr', 'Digital Realty', US, 'Owns and operates data centres leased to enterprises and cloud providers.', [[2, 'dc', 'core', undefined, ck(DOC2.dlr, '10-K, Item 1 (Business): Digital Realty owns, acquires, develops and operates data centres.', '2026-12-15')]], ['https://www.digitalrealty.com/', DOC2.dlr]),
  // Layer 3 and 4: cloud and models
  pub('microsoft', 'Microsoft', US, 'Sells cloud infrastructure and platforms (Azure), productivity and developer software, develops the Phi language models, and partners with OpenAI.', [[3, 'iaas', 'core', undefined, k10('MSFT', '10-K, Item 1 (Business): Azure is a set of cloud services for building, deploying and managing applications, sold on consumption.')], [3, 'paas', 'core', undefined, k10('MSFT', '10-K, Item 1 (Business): Azure lets developers and enterprises build, deploy and manage applications on its cloud platform.')], [5, 'prod', 'core', undefined, k10('MSFT', '10-K, Item 1 (Business): Microsoft 365 Copilot and agents apply AI to everyday work in its productivity software.')], [5, 'dev', 'core', undefined, k10('MSFT', '10-K, Item 1 (Business): server products and cloud services include GitHub, offered in the cloud and on premises.')], [4, 'llm', 'core', undefined, ck(PHI, 'Microsoft’s Azure blog describes Phi-3 as a family of open AI models developed by Microsoft.')]], [K.MSFT, PHI, DOCS.MSFT], 'MSFT'),
  pub('amazon', 'Amazon', US, 'Operates Amazon Web Services, a cloud infrastructure and platform provider, develops the Nova foundation models, and runs retail.', [[3, 'iaas', 'core', undefined, k10('AMZN', '10-K, Item 1 (Business): AWS offers on-demand compute, storage, database and other technology services.')], [3, 'paas', 'core', undefined, k10('AMZN', '10-K, Item 1 (Business): AWS services include managed database, analytics and machine-learning services alongside compute.')], [3, 'cstor', 'core', undefined, k10('AMZN', '10-K, Item 1 (Business): storage is among the on-demand technology services AWS offers.')], [4, 'fm', 'core', undefined, ck(NOVA, 'Amazon announced its own Amazon Nova foundation models, available in Amazon Bedrock.')]], [K.AMZN, NOVA, DOCS.AMZN], 'AMZN'),
  pub('alphabet', 'Alphabet', US, 'Operates Google Cloud and develops Gemini models, TPU accelerators and Google Workspace.', [[3, 'iaas', 'core', undefined, k10('GOOGL', '10-K, Item 1 (Business): Google Cloud Platform earns consumption fees for infrastructure, platform and other cloud services.')], [4, 'fm', 'core', undefined, k10('GOOGL', '10-K, Item 1 (Business): Alphabet’s research teams built Gemini 3, which it calls its most capable AI model.')], [4, 'mm', 'core', undefined, k10('GOOGL', '10-K, Item 1 (Business): Gemini 3 is described as designed for advanced multimodal understanding.')], [4, 'research', 'core', undefined, k10('GOOGL', '10-K, Item 1 (Business): AI research and frontier-model development are centralised and reported in Alphabet-level activities.')], [2, 'accel', 'core', undefined, k10('GOOGL', '10-K, Item 1 (Business): Google designs its own Tensor Processing Units, including the seventh-generation Ironwood, and offers them to cloud customers.')], [5, 'prod', 'core', undefined, k10('GOOGL', '10-K, Item 1 (Business): Gemini for Google Workspace brings AI into Google’s work software.')]], [K.GOOGL, DOCS.GOOGL], 'GOOGL'),
  pub('oracle', 'Oracle', US, 'Sells cloud infrastructure, databases and enterprise applications.', [[3, 'iaas', 'core', undefined, k10('ORCL', '10-K, Item 1 (Business): Oracle Cloud Infrastructure (OCI) provides infrastructure services and also runs Oracle’s cloud applications.')], [3, 'cdb', 'core', undefined, k10('ORCL', '10-K, Item 1 (Business): Oracle AI Database is deployed on Oracle Cloud infrastructure or in customers’ own environments.')], [5, 'esw', 'core', undefined, k10('ORCL', '10-K, Item 1 (Business): Oracle Cloud Applications (OCA) provide integrated enterprise applications.')]], [K.ORCL, DOCS.ORCL], 'ORCL'),
  pub('ibm', 'IBM', US, 'Sells hybrid cloud and AI software, develops the Granite foundation models, and provides consulting services.', [[3, 'ecloud', 'core', undefined, k10('IBM', '10-K, Item 1 (Business): IBM’s hybrid cloud platform and AI help clients modernise applications and workflows.')], [6, 'consult', 'core', undefined, k10('IBM', '10-K, Item 1 (Business): the Consulting segment combines strategy, design, technology and operations expertise to deliver transformation.')], [4, 'fm', 'core', undefined, ck(GRANITE, 'IBM describes Granite as its own family of foundation models, offered in watsonx.')]], [K.IBM, GRANITE, DOCS.IBM], 'IBM'),
  pub('salesforce', 'Salesforce', US, 'Sells cloud-based customer-relationship and enterprise software with AI agents.', [[5, 'esw', 'core', undefined, k10('CRM', '10-K, Item 1 (Business): the Agentforce 360 Platform unites sales, service, marketing, commerce, data and analytics applications.')], [5, 'cs', 'core', undefined, k10('CRM', '10-K, Item 1 (Business): Agentforce Service is a product line, and Item 7 reports its revenue separately.')], [5, 'eai', 'core', undefined, k10('CRM', '10-K, Item 1 (Business): Agentforce embeds autonomous AI agents across Salesforce applications, with Slack as the interface.')], [3, 'dplat', 'adjacent', undefined, k10('CRM', '10-K, Item 1 (Business): Data 360, extended by Informatica, brings enterprise data into Salesforce with governance and lineage.')]], [K.CRM, DOCS.CRM], 'CRM'),
  pub('snowflake', 'Snowflake', US, 'Sells a cloud data platform that runs on the major cloud providers.', [[3, 'dplat', 'core', undefined, k10('SNOW', '10-K, Item 1 (Business): Snowflake delivers the AI Data Cloud, a platform where customers and partners store, process and share data.')], [3, 'cstor', 'adjacent', undefined, k10('SNOW', '10-K, Item 1 (Business): its storage layer is built on scalable cloud storage and separated from compute.')]], [K.SNOW, DOCS.SNOW], 'SNOW'),
  pub('cloudflare', 'Cloudflare', US, 'Provides a global network offering security, performance and edge computing services.', [[3, 'cnet', 'core', undefined, k10('NET', '10-K, Item 1 (Business): application services deliver security, performance and reliability for websites and APIs over its global network.')], [5, 'sec', 'core', undefined, k10('NET', '10-K, Item 1 (Business): its secure access service edge (SASE) platform contains Zero Trust and workplace security services.')], [3, 'paas', 'adjacent', undefined, k10('NET', '10-K, Item 1 (Business): developers build and run applications on Cloudflare Workers, including AI models on serverless GPUs.')]], [K.NET, DOCS.NET], 'NET'),
  pub('meta', 'Meta Platforms', US, 'Develops the Llama open-weight models and runs social platforms.', [[4, 'fm', 'core', undefined, k10('META', '10-K, Item 1 (Business): Meta has released its Llama foundation models.')], [4, 'llm', 'core'], [4, 'oss', 'core', undefined, k10('META', '10-K, Item 1 (Business): Meta has a history of open-sourcing AI, including the Llama models and other tools.')], [4, 'research', 'core', undefined, k10('META', '10-K, Item 1 (Business): Meta says it shares AI resources to accelerate AI research.')]], [K.META, DOCS.META], 'META'),
  E('openai', 'OpenAI', US, 'private', 'AI research company that develops the GPT models and ChatGPT. Private: no ticker, price or valuation is shown.', [[4, 'fm', 'core'], [4, 'llm', 'core'], [4, 'mm', 'core'], [5, 'apps', 'core']], ['https://openai.com/']),
  E('anthropic', 'Anthropic', US, 'private', 'AI safety and research company that develops the Claude models. Private: no ticker, price or valuation is shown.', [[4, 'fm', 'core'], [4, 'llm', 'core'], [4, 'research', 'core'], [5, 'apps', 'core']], ['https://www.anthropic.com/']),
  // Layer 5: applications and enterprise software
  pub('adobe', 'Adobe', US, 'Sells creative, document and marketing software with generative AI features.', [[5, 'apps', 'core', undefined, k10('ADBE', '10-K, Item 1 (Business): Adobe’s creation platform is powered by its Firefly models and partner models.')], [5, 'prod', 'core', undefined, k10('ADBE', '10-K, Item 1 (Business): Acrobat Studio combines Acrobat and Express, moving Acrobat beyond a document productivity app.')]], [K.ADBE, DOCS.ADBE], 'ADBE'),
  pub('servicenow', 'ServiceNow', US, 'Sells workflow-automation software with AI agents for enterprises.', [[5, 'bauto', 'core', undefined, k10('NOW', '10-K, Item 1 (Business), overview: ServiceNow digitalises and streamlines enterprise workflows with AI-powered automation.')], [5, 'eai', 'core', undefined, k10('NOW', '10-K, Item 1 (Business), overview: ServiceNow helps organisations govern, secure and manage AI on the ServiceNow AI Platform.')], [5, 'esw', 'core', undefined, k10('NOW', '10-K, Item 1 (Business), overview: the cloud-based ServiceNow AI Platform delivers workflows across every department.')]], [K.NOW, DOCS.NOW], 'NOW'),
  pub('palantir', 'Palantir', US, 'Sells data-analytics and AI platforms to governments and enterprises.', [[5, 'anal', 'core', undefined, k10('PLTR', '10-K, Item 1 (Business): Foundry is its data operations platform for data management, analytics and workflow development.')], [5, 'eai', 'core', undefined, k10('PLTR', '10-K, Item 1 (Business): its Artificial Intelligence Platform (AIP) combines Palantir’s platforms with generative AI models, including LLMs.')]], [K.PLTR, DOCS.PLTR], 'PLTR'),
  pub('datadog', 'Datadog', US, 'Sells cloud monitoring, security and observability software.', [[5, 'anal', 'core', undefined, k10('DDOG', '10-K, Item 1 (Business): Datadog describes itself as an AI-powered observability and security platform for cloud applications.')], [5, 'sec', 'adjacent', undefined, k10('DDOG', '10-K, Item 1 (Business): cloud security is among the capabilities of its observability and security platform.')]], [K.DDOG, DOCS.DDOG], 'DDOG'),
  pub('crowdstrike', 'CrowdStrike', US, 'Sells cloud-delivered cybersecurity software.', [[5, 'sec', 'core', undefined, k10('CRWD', '10-K, Item 1 (Business): the AI-native CrowdStrike Falcon platform is built for cybersecurity consolidation and to stop breaches.')]], [K.CRWD, DOCS.CRWD], 'CRWD'),
  pub('mongodb', 'MongoDB', US, 'Sells a document database, including its Atlas cloud service.', [[3, 'cdb', 'core', undefined, k10('MDB', '10-K, Item 1 (Business): MongoDB Atlas is a fully managed platform that combines an operational database and vector search.')], [5, 'dev', 'adjacent', undefined, k10('MDB', '10-K, Item 1 (Business): MongoDB describes itself as the developer data platform company.')]], [K.MDB, DOCS.MDB], 'MDB'),
  pub('uipath', 'UiPath', US, 'Sells robotic-process and agentic automation software.', [[5, 'bauto', 'core', undefined, ck(DOC2.uipath, '10-K, Item 1 (Business): UiPath is moving from rule-based automation to agentic automation.', '2026-12-15')], [7, 'pauto', 'core', undefined, ck(DOC2.uipath, '10-K, Item 1 (Business): its platform combines automation, AI agents and people for end-to-end process orchestration.', '2026-12-15')]], ['https://www.uipath.com/', DOC2.uipath]),
  pub('intuit', 'Intuit', US, 'Sells tax, accounting and personal-finance software with AI assistants.', [[5, 'apps', 'core', undefined, ck(DOC2.intuit, '10-K, Item 1 (Business): Intuit Accountant Suite is described as an AI-powered platform for accounting firms.', '2026-12-15')], [5, 'esw', 'core', undefined, ck(DOC2.intuit, '10-K, Item 1 (Business): Intuit Enterprise Suite gives mid-market businesses configurable financial management.', '2026-12-15')]], ['https://www.intuit.com/', DOC2.intuit]),
  // Layer 6: Indian technology services
  pub('tcs', 'TCS', 'India', 'Provides IT consulting, outsourcing and digital services, and also sells some software products.', [[6, 'consult', 'core'], [6, 'outsrc', 'core'], [6, 'dx', 'core']], 'https://www.tcs.com/'),
  pub('infosys', 'Infosys', 'India', 'Provides consulting, outsourcing and digital services, including AI offerings.', [[6, 'consult', 'core', undefined, k10('INFY', '20-F, Item 4 (Information on the Company): Infosys provides AI-first business consulting and technology services.')], [6, 'outsrc', 'core', undefined, k10('INFY', '20-F, Item 4 (Information on the Company): its service lines include application management services, and its SAP practice offers managed services.')], [6, 'dx', 'core', undefined, k10('INFY', '20-F, Item 4 (Information on the Company): Infosys says it helps clients transform their businesses through technology.')]], ['https://www.infosys.com/', DOCS.INFY], 'INFY'),
  pub('hcltech', 'HCLTech', 'India', 'Provides IT and engineering services and sells software through HCLSoftware.', [[6, 'outsrc', 'core'], [6, 'eng', 'core'], [5, 'esw', 'adjacent']], 'https://www.hcltech.com/'),
  pub('wipro', 'Wipro', 'India', 'Provides consulting, IT outsourcing and digital transformation services.', [[6, 'consult', 'core', undefined, k10('WIT', '20-F, Item 4 (Information on the Company): Wipro is a technology services and consulting company, and Consulting Services is one of its four global business lines.')], [6, 'outsrc', 'core', undefined, k10('WIT', '20-F, Items 3 and 4: Wipro provides infrastructure and business process services and prices outsourcing contracts over their life.')], [6, 'dx', 'core', undefined, k10('WIT', '20-F, Item 4 (Information on the Company): Wipro builds solutions for clients’ digital transformation needs.')]], ['https://www.wipro.com/', DOCS.WIT], 'WIT'),
  pub('sify', 'Sify Technologies', 'India', 'Runs data centres, an enterprise network and cloud and managed IT services in India.', [
    [2, 'dc', 'core', undefined, sify('Operates 14 data centres in India with 192.36 MW built capacity and offers colocation (Item 4, Investment in Data Centers).')],
    [2, 'net', 'core', undefined, sify('Runs a network reaching more than 1,700 cities and towns that connects 77 data centres across India, and a cable landing station (Item 4, Overview and Network Services).')],
    [3, 'iaas', 'core', undefined, sify('Enterprise Cloud services: on-demand compute instances on a pay-per-use basis, offered as Compute-as-a-Service and Storage-as-a-Service (Item 4, Digital Services).')],
    [3, 'ecloud', 'core', undefined, sify('Enterprise Cloud services take organisations from hosted to hybrid to public cloud (Item 4, Digital Services).')],
    [6, 'outsrc', 'core', undefined, sify('Remote and Onsite Infrastructure Managed services run and support customers’ operating systems, applications and databases (Item 4, Cloud and Managed Services).')],
    [6, 'cloudc', 'core', undefined, sify('Offers cloud advisory and migration services (Item 4, Enterprise Cloud services).')],
  ], [SIFY_20F, 'https://www.sifytechnologies.com/'], 'SIFY'),
  pub('techm', 'Tech Mahindra', 'India', 'Provides IT services with a focus on telecom and enterprise clients.', [[6, 'consult', 'core'], [6, 'outsrc', 'core']], 'https://www.techmahindra.com/'),
  pub('ltimindtree', 'LTIMindtree', 'India', 'Provides IT consulting and digital transformation services.', [[6, 'consult', 'core'], [6, 'dx', 'core'], [6, 'outsrc', 'core']], 'https://www.ltimindtree.com/'),
  pub('persistent', 'Persistent Systems', 'India', 'Provides software product engineering and digital engineering services.', [[6, 'swdev', 'core'], [6, 'dx', 'core']], 'https://www.persistent.com/'),
  pub('coforge', 'Coforge', 'India', 'Provides software development and digital engineering services.', [[6, 'swdev', 'core'], [6, 'dx', 'core']], 'https://www.coforge.com/'),
  pub('mphasis', 'Mphasis', 'India', 'Provides cloud and digital transformation services.', [[6, 'dx', 'core'], [6, 'cloudc', 'core']], 'https://www.mphasis.com/'),
  pub('kpit', 'KPIT Technologies', 'India', 'Provides software engineering for vehicles, including driver-assistance and electrification software.', [[6, 'eng', 'core'], [7, 'av', 'adjacent', true]], 'https://www.kpit.com/'),
  pub('tataelxsi', 'Tata Elxsi', 'India', 'Provides design and engineering services for automotive, media and healthcare clients.', [[6, 'eng', 'core'], [7, 'av', 'adjacent', true]], 'https://www.tataelxsi.com/'),
  pub('ltts', 'L&T Technology Services', 'India', 'Provides engineering and R&D services across industries.', [[6, 'eng', 'core']], 'https://www.ltts.com/'),
  pub('cyient', 'Cyient', 'India', 'Provides engineering and technology services.', [[6, 'eng', 'core']], 'https://www.cyient.com/'),
  pub('zensar', 'Zensar Technologies', 'India', 'Provides digital and software services.', [[6, 'dx', 'core'], [6, 'swdev', 'core']], 'https://www.zensar.com/'),
  pub('ofss', 'Oracle Financial Services Software', 'India', 'Sells banking software products and related implementation services; Oracle holds a majority stake.', [[5, 'esw', 'core'], [6, 'eimpl', 'adjacent']], 'https://www.oracle.com/'),
  // Layer 7: robotics and automation
  pub('rockwell', 'Rockwell Automation', US, 'Makes industrial automation hardware and software.', [[7, 'pauto', 'core', undefined, ck(DOC2.rockwell, '10-K, Item 1 (Business): the Software & Control segment sells control software and hardware, simulation and industrial network infrastructure.', '2026-12-15')], [7, 'iai', 'adjacent', true]], ['https://www.rockwellautomation.com/', DOC2.rockwell]),
  pub('teradyne', 'Teradyne', US, 'Makes semiconductor test equipment and, through Teradyne Robotics, collaborative and mobile robots.', [[1, 'equip', 'core', undefined, ck(DOC2.teradyne, '10-K, Item 1 (Business): Teradyne’s automated test systems test semiconductors and other electronics.', '2026-12-15')], [7, 'irobot', 'core', undefined, ck(DOC2.teradyne, '10-K, Item 1 (Business): its Robotics segment sells Universal Robots cobot arms and Mobile Industrial Robots.', '2026-12-15')], [7, 'wauto', 'adjacent', undefined, ck(DOC2.teradyne, '10-K, Item 1 (Business): Mobile Industrial Robots navigate manufacturing and warehouse floors; this is material handling, not a dedicated warehouse system, so the role is adjacent.', '2026-12-15')]], ['https://www.teradyne.com/', DOC2.teradyne]),
  pub('symbotic', 'Symbotic', US, 'Builds AI-enabled warehouse automation systems.', [[7, 'wauto', 'core', undefined, ck(DOC2.symbotic, '10-K, Item 1 (Business): Symbotic’s robotic systems move, store and sort cases and items in warehouses.', '2026-12-15')]], ['https://www.symbotic.com/', DOC2.symbotic]),
  pub('cognex', 'Cognex', US, 'Makes machine-vision systems and barcode readers.', [[7, 'mvis', 'core', undefined, ck(DOC2.cognex, '10-K, Item 1 (Business): Cognex makes industrial machine vision systems.', '2026-12-15')]], ['https://www.cognex.com/', DOC2.cognex]),
  pub('tesla', 'Tesla', US, 'Makes electric vehicles and develops driver-assistance and autonomy software.', [[7, 'av', 'core', undefined, ck(DOC2.tesla, '10-K, Item 1 (Business): Tesla launched Robotaxi in June 2025 and calls it an autonomous ride-hailing platform; Full Self-Driving is sold as supervised.', '2026-12-15')], [7, 'auton', 'core', true]], ['https://www.tesla.com/', DOC2.tesla]),
]

const R = (from: string, to: string, kind: RelKind, type: string, text: string, sources: string[], check?: Check): Relation => ({ from, to, kind, type, text, sources, ...(check ? { check } : {}) })
export const RELATIONS: Relation[] = [
  R('tsmc', 'nvidia', 'commercial', 'Manufactures for', 'NVIDIA relies on contract foundries, and its filings name TSMC as one of them.', [K.NVDA]),
  R('tsmc', 'amd', 'commercial', 'Manufactures for', 'AMD relies on contract foundries, and its filings name TSMC as one of them.', [K.AMD]),
  R('tsmc', 'broadcom', 'commercial', 'Manufactures for', 'Broadcom relies on contract foundries, and its filings name TSMC as one of them.', [K.AVGO]),
  R('asml', 'tsmc', 'commercial', 'Supplies technology to', 'ASML supplies lithography systems to leading chipmakers, TSMC among them.', ['https://www.asml.com/']),
  R('amat', 'tsmc', 'commercial', 'Supplies technology to', 'Applied Materials supplies fabrication equipment to leading chipmakers, TSMC among them.', ['https://www.appliedmaterials.com/']),
  R('micron', 'nvidia', 'commercial', 'Supplies technology to', 'Micron’s HBM3E memory is part of NVIDIA H200 GPUs.', [MICRON_H200], ck(MICRON_H200, 'Micron’s press release says its 24GB HBM3E will be part of NVIDIA H200 Tensor Core GPUs.')),
  R('micron', 'amd', 'commercial', 'Supplies technology to', 'Micron’s HBM3E memory is designed into AMD Instinct MI350 Series GPUs.', [MICRON_AMD], ck(MICRON_AMD, 'Micron’s press release says its HBM3E 36GB 12-high memory is designed into the AMD Instinct MI350 Series.')),
  R('microsoft', 'openai', 'commercial', 'Operates infrastructure for', 'Azure hosts OpenAI models, and Microsoft is an investor in and partner of OpenAI.', [K.MSFT]),
  R('amazon', 'anthropic', 'commercial', 'Operates infrastructure for', 'AWS is a cloud partner of Anthropic, and Amazon is an investor in Anthropic.', [K.AMZN]),
  R('amazon', 'snowflake', 'commercial', 'Operates infrastructure for', 'Snowflake runs its platform on AWS, among other clouds.', [K.SNOW]),
  R('microsoft', 'snowflake', 'commercial', 'Operates infrastructure for', 'Snowflake runs its platform on Azure, among other clouds.', [K.SNOW]),
  R('alphabet', 'snowflake', 'commercial', 'Operates infrastructure for', 'Snowflake runs its platform on Google Cloud, among other clouds.', [K.SNOW]),
  R('nvidia', 'amazon', 'integration', 'Integrates with', 'AWS offers compute instances built on NVIDIA GPUs.', ['https://aws.amazon.com/']),
  R('nvidia', 'microsoft', 'integration', 'Integrates with', 'Azure offers virtual machines built on NVIDIA GPUs.', ['https://azure.microsoft.com/']),
  R('nvidia', 'alphabet', 'integration', 'Integrates with', 'Google Cloud offers compute built on NVIDIA GPUs.', ['https://cloud.google.com/']),
  R('nvidia', 'amd', 'competitive', 'Competes with', 'Both design GPUs and AI accelerators and name each other as competitors.', [K.NVDA, K.AMD]),
  R('amd', 'intel', 'competitive', 'Competes with', 'Both design x86 CPUs and name each other as competitors.', [K.AMD, K.INTC]),
  R('microsoft', 'amazon', 'competitive', 'Competes with', 'Azure and AWS compete in cloud infrastructure and platforms.', [K.MSFT, K.AMZN]),
  R('microsoft', 'alphabet', 'competitive', 'Competes with', 'Azure and Google Cloud compete in cloud infrastructure and platforms.', [K.MSFT, K.GOOGL]),
  R('amazon', 'alphabet', 'competitive', 'Competes with', 'AWS and Google Cloud compete in cloud infrastructure and platforms.', [K.AMZN, K.GOOGL]),
  R('equinix', 'dlr', 'competitive', 'Competes with', 'Both operate data centres for enterprise and cloud customers.', ['https://www.equinix.com/', 'https://www.digitalrealty.com/']),
]
