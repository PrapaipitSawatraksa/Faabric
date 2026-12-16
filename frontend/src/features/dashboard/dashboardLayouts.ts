export const widgets = {
  ph: { th: 'pH', en: 'pH', fields: ['ph'], unit: '' },
  conductivity: { th: 'ค่าการนำไฟฟ้า', en: 'Conductivity', fields: ['conductivity'], unit: 'µS/cm' },
  flow: { th: 'อัตราการไหล', en: 'Flow rate', fields: ['flow_rate', 'flow'], unit: 'm³/h' },
  resistivity: { th: 'ความต้านทานจำเพาะ EDI', en: 'EDI resistivity', fields: ['edi_resistivity', 'edi_resistvity'], unit: 'MΩ·cm' },
  ediTank: { th: 'ระดับถังน้ำ EDI', en: 'EDI tank level', fields: ['EDItankpercent', 'tank5_level', 'level_tank_5_percent'], unit: '%' },
  waterTank: { th: 'ระดับถังน้ำเข้า', en: 'Feed water tank level', fields: ['level_tank_2_percent', 'Watertankpercent'], unit: '%' },
  ro1Tank: { th: 'ระดับถัง RO1', en: 'RO1 tank level', fields: ['level_tank_3_percent', 'RO1percent', 'tank3_level'], unit: '%' },
  ro2Tank: { th: 'ระดับถัง RO2', en: 'RO2 tank level', fields: ['level_tank_4_percent', 'RO2percent', 'tank4_level'], unit: '%' },
  status: { th: 'สถานะข้อมูล EDI', en: 'EDI data status', fields: [], unit: '' },
} as const;

type BuiltInWidget = keyof typeof widgets;
type CustomWidgetId = `custom-${string}`;
export type Widget = BuiltInWidget | CustomWidgetId;
export const widgetIds = Object.keys(widgets) as BuiltInWidget[];
export const widgetFieldLimit = 120;
export const widgetUnitLimit = 20;
export type CustomWidget = {
  id: CustomWidgetId;
  label: string;
  field: string;
  unit: string;
  sensor?: Exclude<BuiltInWidget, 'status'>;
  topic?: string;
};

export function widgetDefinition(id: Widget, customWidgets: readonly CustomWidget[] = []) {
  if (Object.hasOwn(widgets, id)) return widgets[id as BuiltInWidget];
  const custom = customWidgets.find(widget => widget.id === id);
  return custom && { en: custom.label, th: custom.label, fields: custom.sensor ? widgets[custom.sensor].fields : [custom.field], unit: custom.unit };
}
export const widgetFormats = {
  value: { th: 'ตัวเลข', en: 'Number' },
  line: { th: 'กราฟเส้น', en: 'Line chart' },
  bars: { th: 'กราฟแท่ง', en: 'Bar chart' },
  gauge: { th: 'มาตรวัดระดับ', en: 'Level gauge' },
  twin: { th: 'โมเดลสามมิติ', en: '3D twin' },
  health: { th: 'สถานะอุปกรณ์', en: 'Equipment health' },
  details: { th: 'สถานะและ JSON', en: 'Status and JSON' },
  summary: { th: 'สถานะแบบย่อ', en: 'Compact status' },
} as const;
export type WidgetFormat = keyof typeof widgetFormats;
export type WidgetFormats = Partial<Record<Widget, WidgetFormat>>;
export const widgetSizes = {
  small: { th: 'เล็ก', en: 'Small' },
  medium: { th: 'กลาง', en: 'Medium' },
  large: { th: 'ใหญ่', en: 'Large' },
  full: { th: 'เต็มแถว', en: 'Full row' },
} as const;
export type WidgetSize = keyof typeof widgetSizes;
export const widgetSizeIds = Object.keys(widgetSizes) as WidgetSize[];
export const widgetTitleLimit = 45;
export const widgetGridColumns = 12;
export const minWidgetColumns = 3;
export const minWidgetHeight = 184;
export const maxWidgetHeight = 1600;
export type WidgetDimensions = { columns?: number; height?: number };
export type WidgetAppearance = WidgetDimensions & { color?: string; size?: WidgetSize; title?: string };
export type WidgetAppearances = Partial<Record<Widget, WidgetAppearance>>;
export type DashboardSystem = 'edi' | 'air';
export type DashboardTemplate = 'blank' | DashboardSystem;
export const dashboardSystemNames: Record<DashboardSystem, string> = {
  edi: 'EDI Water System',
  air: 'Air Compressor',
};

export type DashboardLayout = {
  id: string;
  name: string;
  system?: DashboardSystem;
  updatedAt?: number;
  widgets: Widget[];
  formats?: WidgetFormats;
  appearances?: WidgetAppearances;
  customWidgets?: CustomWidget[];
};

export function normalizeAppearance(input: unknown): WidgetAppearance | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const { color, size, title, columns, height } = input as Record<string, unknown>;
  const appearance: WidgetAppearance = {};
  if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) appearance.color = color.toLowerCase();
  const validSize = widgetSizeIds.find(value => value === size);
  if (validSize) appearance.size = validSize;
  if (typeof columns === 'number' && Number.isInteger(columns) && columns >= minWidgetColumns && columns <= widgetGridColumns) appearance.columns = columns;
  if (typeof height === 'number' && Number.isInteger(height) && height >= minWidgetHeight && height <= maxWidgetHeight) appearance.height = height;
  if (typeof title === 'string' && title.trim()) appearance.title = title.trim().slice(0, widgetTitleLimit);
  return Object.keys(appearance).length ? appearance : undefined;
}

export function formatsFor(id: Widget, customWidgets?: readonly CustomWidget[]): readonly WidgetFormat[] {
  if (id === 'status') return ['details', 'summary'];
  if (!Object.hasOwn(widgets, id) && customWidgets?.some(widget => widget.id === id)) {
    return ['value', 'line', 'bars', 'gauge', 'twin', 'health'];
  }
  return widgetDefinition(id, customWidgets)?.unit === '%' ? ['value', 'line', 'bars', 'gauge'] : ['value', 'line', 'bars'];
}

export function formatFor(id: Widget, saved?: unknown, customWidgets?: readonly CustomWidget[]): WidgetFormat {
  const formats = formatsFor(id, customWidgets);
  return formats.find(format => format === saved) ?? formats[0];
}

export const ediTemplateWidgets: readonly Widget[] = ['ph', 'conductivity', 'flow', 'resistivity', 'status'];

const starter: DashboardLayout = {
  id: 'edi-overview',
  name: 'EDI Water System',
  widgets: [...ediTemplateWidgets],
};

export const dashboardNameLimit = 60;
const storageKey = (userId: string) => 'faabric.dashboards.v1.' + userId;

function loadCustomWidgets(input: unknown): CustomWidget[] {
  if (!Array.isArray(input)) return [];
  const result: CustomWidget[] = [];
  for (const item of input) {
    if (!item || typeof item.id !== 'string' || !/^custom-[0-9a-f]{32}$/.test(item.id)
      || result.some(widget => widget.id === item.id)
      || typeof item.label !== 'string' || !item.label.trim()
      || typeof item.field !== 'string' || !item.field.trim() || item.field.length > widgetFieldLimit) continue;
    result.push({
      id: item.id as CustomWidgetId,
      label: item.label.trim().slice(0, widgetTitleLimit),
      field: item.field,
      ...(typeof item.sensor === 'string' && item.sensor !== 'status' && Object.hasOwn(widgets, item.sensor) ? { sensor: item.sensor } : {}),
      ...(typeof item.topic === 'string' && item.topic.trim() && item.topic.length <= 1024 ? { topic: item.topic } : {}),
      unit: typeof item.unit === 'string' ? item.unit.trim().slice(0, widgetUnitLimit) : '',
    });
  }
  return result;
}

export function makeDashboardId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
}

export function loadDashboards(userId: string): DashboardLayout[] {
  try {
    const stored = localStorage.getItem(storageKey(userId));
    if (stored === null) return [starter];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [starter];

    const layouts: DashboardLayout[] = [];
    for (const item of parsed) {
      if (!item || typeof item.id !== 'string' || typeof item.name !== 'string' ||
        !item.name.trim() || !Array.isArray(item.widgets) || layouts.some(layout => layout.id === item.id)) continue;
      const customWidgets = loadCustomWidgets(item.customWidgets);
      const ids: Widget[] = [...widgetIds, ...customWidgets.map(widget => widget.id)];
      const selected: Widget[] = [...new Set<Widget>(item.widgets.filter((id: Widget) => ids.includes(id)))];
      const formats: WidgetFormats = {};
      const appearances: WidgetAppearances = {};
      for (const id of ids) {
        if (item.formats?.[id] !== undefined) formats[id] = formatFor(id, item.formats[id], customWidgets);
        const appearance = normalizeAppearance(item.appearances?.[id]);
        if (appearance) appearances[id] = appearance;
      }
      layouts.push({
        id: item.id, name: item.name, widgets: selected,
        ...(item.system === 'air' || item.system === 'edi' ? { system: item.system } : {}),
        ...(typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) &&
          item.updatedAt > 0 && item.updatedAt <= Date.now() ? { updatedAt: item.updatedAt } : {}),
        ...(Object.keys(formats).length ? { formats } : {}),
        ...(Object.keys(appearances).length ? { appearances } : {}),
        ...(customWidgets.length ? { customWidgets } : {}),
      });
    }
    return layouts.length ? layouts : [starter];
  } catch {
    return [starter];
  }
}

export function saveDashboard(userId: string, layout: DashboardLayout) {
  const layouts = loadDashboards(userId);
  const index = layouts.findIndex(item => item.id === layout.id);
  if (index === -1) layouts.push(layout);
  else layouts[index] = layout;
  localStorage.setItem(storageKey(userId), JSON.stringify(layouts));
  return layouts;
}

export function canDeleteDashboard(id: string) {
  return id !== starter.id;
}

export function deleteDashboard(userId: string, id: string) {
  const layouts = loadDashboards(userId);
  if (!canDeleteDashboard(id)) return layouts;
  const next = layouts.filter(layout => layout.id !== id);
  localStorage.setItem(storageKey(userId), JSON.stringify(next));
  return next;
}
