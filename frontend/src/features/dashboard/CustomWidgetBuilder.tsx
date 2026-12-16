import { useEffect, useRef, useState } from 'react';
import { api } from '../../shared/api';
import { telemetryFieldNames } from '../../shared/telemetryPayload';
import type { Language } from '../../shared/i18n';
import { reading } from './DashboardChart';
import {
  makeDashboardId, widgetFieldLimit, widgetTitleLimit, widgetUnitLimit, type CustomWidget,
} from './dashboardLayouts';

export function CustomWidgetBuilder({ language, onAdd, onCancel }: {
  language: Language;
  onAdd: (widget: CustomWidget) => void;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState('');
  const [field, setField] = useState('');
  const [unit, setUnit] = useState('');
  const [knownFields, setKnownFields] = useState<string[]>([]);
  const nameInput = useRef<HTMLInputElement>(null);
  const thai = language === 'th';

  useEffect(() => {
    nameInput.current?.focus();
    const controller = new AbortController();
    api.latest(controller.signal).then(row => {
      if (controller.signal.aborted || !row) return;
      setKnownFields(telemetryFieldNames(row.payload).filter(key =>
        key.length <= widgetFieldLimit && reading(row.payload, [key]) !== null).sort());
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  return <fieldset className="dashboard-panel dashboard-custom-builder">
    <legend>{thai ? 'วิดเจ็ตใหม่' : 'New widget'}</legend>
    <div className="dashboard-builder-fields">
      <label>
        {thai ? 'ชื่อวิดเจ็ต' : 'Widget name'}
        <input ref={nameInput} value={label} maxLength={widgetTitleLimit} onChange={event => setLabel(event.currentTarget.value)} />
      </label>
      <label>
        {thai ? 'คีย์ข้อมูล MQTT' : 'MQTT payload key'}
        <input value={field} maxLength={widgetFieldLimit} list="dashboard-mqtt-fields" autoComplete="off"
          placeholder="pressureSand" onChange={event => setField(event.currentTarget.value)} />
        <datalist id="dashboard-mqtt-fields">
          {knownFields.map(key => <option key={key} value={key} />)}
        </datalist>
      </label>
      <label>
        {thai ? 'หน่วย (ไม่บังคับ)' : 'Unit (optional)'}
        <input value={unit} maxLength={widgetUnitLimit} placeholder="bar"
          onChange={event => setUnit(event.currentTarget.value)} />
      </label>
    </div>
    <p className="dashboard-note">{thai ? 'เลือกหรือพิมพ์คีย์ของฟิลด์ตัวเลขตามชื่อใน JSON ของหน้า MQTT' : 'Choose or type the exact key of a numeric field from the MQTT JSON.'}</p>
    <div className="dashboard-actions">
      <button type="button" className="dashboard-primary" disabled={!label.trim() || !field.trim()}
        onClick={() => onAdd({
          id: `custom-${makeDashboardId()}`, label: label.trim(), field: field.trim(), unit: unit.trim(),
        })}>{thai ? 'เพิ่มวิดเจ็ต' : 'Add widget'}</button>
      <button type="button" onClick={onCancel}>{thai ? 'ยกเลิก' : 'Cancel'}</button>
    </div>
  </fieldset>;
}
