/**
 * Scanning regions. Each region is one of an ultrasound engine's surface windows; a region
 * belongs to one scan (renal, gastric, cardiac, lung, DVT — src/scans/registry.ts), and each
 * scan runs its own engine in its own worker. The renal regions are the original three: their
 * hotspot anchor and their part lists come from the body's manifest (tools/pipeline). The other
 * scans' regions are placed from their engine (the window's home footprint, mapped through that
 * engine's alignment) and pick their parts by name from the manifest at load.
 */
import type { ScanId } from '../scans/registry';
import type { PartInfo } from './manifest';

type Part = Pick<PartInfo, 'name' | 'system'>;
export type PartTest = (p: Part) => boolean;
const named = (re: RegExp): PartTest => (p) => re.test(p.name);

export type RegionId =
  | 'right-flank' | 'left-flank' | 'suprapubic'
  | 'epigastric'
  | 'parasternal' | 'apical' | 'subcostal'
  | 'right-chest' | 'left-chest'
  | 'right-leg' | 'left-leg';
/** an engine window id (each scan has its own set) */
export type EngineWindow = string;

export interface Region {
  id: RegionId;
  scan: ScanId;
  /** the engine window this region opens on */
  window: EngineWindow;
  label: string;
  /** what the region is for, one line */
  blurb: string;
  /** keyboard shortcut */
  key?: string;
  /** the standard views offered in this region (engine view ids; may lie on other windows of the same scan) */
  views: string[];
  /**
   * Camera framing on entry: the sphere to fit (radius, m) and the direction to look from, in
   * body RAS (+x patient right, +y anterior = up on the bed, +z head).
   */
  frame: { radius: number; dir: [number, number, number] };
  /** the engine view the probe starts on when the region is inspected */
  startView: string;
  /** the arm on this side is hidden while the region is inspected */
  arm?: 'right' | 'left';
  /**
   * Regions that are not in the manifest: the parts never cut away around the probe (the organ
   * being scanned) and the parts kept when isolating, picked from the manifest by name; and the
   * mesh parts the scan's engine geometry replaces — while the region is inspected (`hide`: the
   * engine's stomach or heart is shown whole instead), or only inside the cut-away sphere
   * (`hideInCut`: the engine's ribs or vessels are drawn there).
   */
  parts?: { targets: PartTest; isolate: PartTest; hide?: PartTest; hideInCut?: PartTest };
  /** a case parameter the region sets in its engine on entry (DVT: which leg) */
  enter?: Record<string, unknown>;
}

const LEG_VESSELS = (side: 'Right' | 'Left') => named(new RegExp(`^${side} (common femoral|femoral|deep femoral|popliteal|great saphenous|superficial femoral) (vein|artery)$`, 'i'));
/** the heart: BodyParts3D / HRA "cardiac" parts, the papillary muscles, the coronary vessels */
const HEART: PartTest = (p) => p.system === 'cardiac' || /papillary muscle of (left|right) ventricle|coronary|cardiac vein|great vein of heart|vein of left (atrium|ventricle)|interventricular branch|circumflex/i.test(p.name);
const HEART_ISOLATE: PartTest = (p) => HEART(p) || /aorta|pulmonary trunk|(left|right) pulmonary artery|vena cava|pulmonary vein|sternum|costal cartilage|diaphragm/i.test(p.name);
const STOMACH = named(/^(stomach|pancreas|parenchyma of pancreas|head of pancreas|body of pancreas|tail of pancreas|gallbladder)$/i);
const RIBS = (side: 'Right' | 'Left') => named(new RegExp(`^${side} (first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) rib$|^${side} lung|^${side} .*lobe of lung`, 'i'));

export const REGIONS: Region[] = [
  // ---- renal (the original three; unchanged)
  {
    id: 'right-flank', scan: 'renal', window: 'ruq', label: 'Right flank', key: '1', arm: 'right',
    blurb: 'Right kidney, long and short axis, with the liver beside it.',
    views: ['rk-long', 'rk-short'], frame: { radius: 0.34, dir: [1, 0.42, -0.06] }, startView: 'rk-long',
  },
  {
    id: 'left-flank', scan: 'renal', window: 'luq', label: 'Left flank', key: '2', arm: 'left',
    blurb: 'Left kidney, long and short axis, with the spleen beside it.',
    views: ['lk-long', 'lk-short'], frame: { radius: 0.34, dir: [-1, 0.38, -0.1] }, startView: 'lk-long',
  },
  {
    id: 'suprapubic', scan: 'renal', window: 'pelvis', label: 'Suprapubic', key: '3',
    blurb: 'Bladder, transverse and sagittal; Foley balloon.',
    views: ['bl-trans', 'bl-sag'], frame: { radius: 0.34, dir: [0.45, 1, -0.6] }, startView: 'bl-trans',
  },
  // ---- gastric
  {
    id: 'epigastric', scan: 'gastric', window: 'epigastric', label: 'Epigastric', key: '4',
    blurb: 'Gastric antrum, sagittal, supine and right lateral; volume from the antral area.',
    views: ['ant-sag-sup', 'ant-sag-rld', 'ant-trans', 'ant-ivc', 'pyl-duod', 'body-lsc'],
    frame: { radius: 0.3, dir: [0.25, 1, -0.45] }, startView: 'ant-sag-sup',
    parts: { targets: STOMACH, hide: STOMACH, isolate: named(/stomach|duoden|pancrea|liver|hepatovenous|gallbladder|abdominal aorta|inferior vena cava|superior mesenteric|celiac|splenic vein/i) },
  },
  // ---- cardiac
  {
    id: 'parasternal', scan: 'cardiac', window: 'parasternal', label: 'Parasternal', key: '5',
    blurb: 'Parasternal long and short axis (left lateral position).',
    views: ['plax', 'psax-mid', 'psax-apical', 'ps-rvout', 'ps-rvin', 'psax-ao', 'psax-basal'],
    frame: { radius: 0.26, dir: [-0.35, 1, 0.15] }, startView: 'plax',
    parts: { targets: HEART, hide: HEART, isolate: HEART_ISOLATE },
  },
  {
    id: 'apical', scan: 'cardiac', window: 'apical', label: 'Apical', key: '6', arm: 'left',
    blurb: 'Apical four-, five-, two- and three-chamber views (left lateral position).',
    views: ['a4c', 'a5c', 'a2c', 'a3c'],
    frame: { radius: 0.26, dir: [-0.8, 0.75, 0] }, startView: 'a4c',
    parts: { targets: HEART, hide: HEART, isolate: HEART_ISOLATE },
  },
  {
    id: 'subcostal', scan: 'cardiac', window: 'subcostal', label: 'Subcostal', key: '7',
    blurb: 'Subcostal four-chamber and the IVC, supine.',
    views: ['sc4c', 'ivc-lax', 'ivc-sax', 'sc-mid', 'sc-apical', 'sc-rvio', 'sc-basal'],
    frame: { radius: 0.3, dir: [0.1, 1, -0.6] }, startView: 'sc4c',
    parts: { targets: HEART, hide: HEART, isolate: (p) => HEART_ISOLATE(p) || /liver|hepatovenous|hepatic vein/i.test(p.name) },
  },
  // ---- lung
  {
    id: 'right-chest', scan: 'lung', window: 'right', label: 'Right chest', key: '8', arm: 'right',
    blurb: 'Right lung, zones R1–R3: pleura, sliding, B-lines, the base.',
    views: ['R1', 'R2', 'R3'], frame: { radius: 0.3, dir: [0.7, 1, 0.1] }, startView: 'R1',
    parts: { targets: named(/^right .*(lung|lobe)/i), hideInCut: RIBS('Right'), isolate: named(/lung|lobe|diaphragm|liver|hepatovenous|^right .* rib$|sternum/i) },
  },
  {
    id: 'left-chest', scan: 'lung', window: 'left', label: 'Left chest', key: '9', arm: 'left',
    blurb: 'Left lung, zones L1–L3: pleura, sliding, B-lines, the base.',
    views: ['L1', 'L2', 'L3'], frame: { radius: 0.3, dir: [-0.7, 1, 0.1] }, startView: 'L1',
    parts: { targets: named(/^left .*(lung|lobe)/i), hideInCut: RIBS('Left'), isolate: named(/lung|lobe|diaphragm|spleen|^left .* rib$|sternum/i) },
  },
  // ---- DVT
  {
    id: 'right-leg', scan: 'dvt', window: 'groin', label: 'Right leg', enter: { leg: 'right' },
    blurb: 'Right leg compression: groin, thigh and knee — six points.',
    views: ['p1', 'p2', 'p3', 'p4', 'p6', 'p5'], frame: { radius: 0.3, dir: [0.35, 1, -0.2] }, startView: 'p1',
    parts: { targets: LEG_VESSELS('Right'), hideInCut: LEG_VESSELS('Right'), isolate: named(/^right .*(femoral|popliteal|saphenous)|^right (femur|patella)$/i) },
  },
  {
    id: 'left-leg', scan: 'dvt', window: 'groin', label: 'Left leg', enter: { leg: 'left' },
    blurb: 'Left leg compression: groin, thigh and knee — six points.',
    views: ['p1', 'p2', 'p3', 'p4', 'p6', 'p5'], frame: { radius: 0.3, dir: [-0.35, 1, -0.2] }, startView: 'p1',
    parts: { targets: LEG_VESSELS('Left'), hideInCut: LEG_VESSELS('Left'), isolate: named(/^left .*(femoral|popliteal|saphenous)|^left (femur|patella)$/i) },
  },
];

export const REGION_BY_ID: Record<RegionId, Region> = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, Region>;

export function regionForKey(key: string): Region | undefined {
  return REGIONS.find((r) => r.key === key);
}

export function regionsOf(scan: ScanId): Region[] {
  return REGIONS.filter((r) => r.scan === scan);
}
