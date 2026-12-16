import { useRef, useState } from 'react';
import type { Language } from '../../shared/i18n';
import { DashboardSystemMenu } from '../dashboard/DashboardSystemMenu';
import { categories, type Category } from '../design-mode/catalog';
import { equipmentImages } from '../design-mode/equipmentImages';
import { equipmentGuide, troubleshooting } from './equipmentGuide';
import { manualChapters, sensorRows, type ManualDestination } from './manualContent';
import './system-manual.css';

const icons = {
  home: 'm3 10 9-7 9 7v10h-6v-6H9v6H3z',
  book: 'M4 4h7a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H4zM14 7a3 3 0 0 1 3-3h3v14h-3a3 3 0 0 0-3 3',
  search: 'm21 21-5-5m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  external: 'M13 5h6v6m0-6-8 8m6 0v6H5V7h6',
  print: 'M6 8V3h12v5m0 9h3V9H3v8h3m0-4h12v8H6zM17 11h1',
} as const;

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}

export function SystemManual({ language, onViewEquipment, onOpenPage, canSimulate }: {
  language: Language;
  onOpenPage: (page: ManualDestination) => void;
  canSimulate: boolean;
  onViewEquipment: (equipment: 'stack' | 'tank') => void;
}) {
  const [system, setSystem] = useState<Category>('edi');
  const [activeId, setActiveId] = useState('overview');
  const contentRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const thai = language === 'th';
  const equipment = equipmentGuide(system);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matches = (parts: readonly string[]) => parts.join(' ').toLocaleLowerCase().includes(normalizedQuery);
  const systemName = categories[system].label;
  const pageName = thai ? 'คู่มือระบบ' : 'System Manual';
  const equipmentTitle = thai ? 'อุปกรณ์ในระบบ' : 'Equipment in this system';
  const troubleshootingTitle = thai ? 'การแก้ปัญหา' : 'Troubleshooting';
  const sensorTitle = thai ? 'ฟิลด์ MQTT ของระบบ EDI' : 'EDI MQTT sensor fields';
  const purposeLabel = thai ? 'หน้าที่ของอุปกรณ์' : 'Purpose';
  const monitorLabel = thai ? 'สิ่งที่ติดตามบนเว็บ' : 'What to monitor';
  const tagsLabel = thai ? 'ฟิลด์ MQTT ที่เกี่ยวข้อง' : 'Related MQTT fields';
  const empty = thai ? 'ไม่พบข้อมูลที่ตรงกับคำค้น' : 'No matching entries found.';
  const articles = manualChapters.flatMap(chapter => [...chapter.articles]);
  const results = equipment.filter(entry => matches([
    equipmentTitle, entry.name.th, entry.name.en, entry.purpose.th, entry.purpose.en, entry.monitor.th, entry.monitor.en, ...(entry.tags ?? []),
  ]));
  const helpResults = troubleshooting.filter(item => matches([troubleshootingTitle, item.title.th, item.title.en, item.detail.th, item.detail.en]));
  const showSensors = system === 'edi' && matches([sensorTitle, 'sensor telemetry เซนเซอร์ หน่วย', ...sensorRows.flat()]);
  const groups = [
    ...manualChapters.map(chapter => ({
      id: chapter.id,
      title: chapter.title[language],
      items: chapter.articles.filter(item => matches([
        chapter.title.th, chapter.title.en, item.title.th, item.title.en, item.intro.th, item.intro.en,
        ...item.steps.flatMap(step => [step.th, step.en]), item.example ?? '',
      ])).map(item => ({ id: item.id, label: item.title[language] })),
    })),
    { id: 'reference', title: thai ? 'ข้อมูลอ้างอิง' : 'Reference', items: [
      ...(showSensors ? [{ id: 'sensors', label: sensorTitle }] : []),
      ...results.map(item => ({ id: `equipment-${item.id}`, label: item.name[language], image: equipmentImages[item.imageId] })),
    ]},
    { id: 'troubleshooting', title: troubleshootingTitle, items: helpResults.map(item => ({
      id: `help-${troubleshooting.indexOf(item)}`, label: item.title[language],
    }))},
  ].filter(group => group.items.length > 0);
  const visibleGroup = groups.find(group => group.items.some(item => item.id === activeId)) ?? groups[0];
  const visibleId = visibleGroup?.items.find(item => item.id === activeId)?.id ?? visibleGroup?.items[0]?.id;
  const selected = equipment.find(entry => `equipment-${entry.id}` === visibleId);
  const selectedArticle = articles.find(item => item.id === visibleId);
  const help = troubleshooting.find((_, index) => `help-${index}` === visibleId);

  function showArticle(id: string) {
    setActiveId(id);
    const content = contentRef.current;
    if (!content) return;
    content.focus({ preventScroll: true });
    if (content.getBoundingClientRect().top > window.innerHeight * 0.65) {
      content.scrollIntoView({ block: 'start' });
    }
  }

  function sensorTable() {
    return <table className="manual-sensor-table">
      <thead><tr>{(thai ? ['จุดวัด', 'ฟิลด์ใน data', 'หน่วย'] : ['Measurement', 'Field in data', 'Unit'])
        .map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{sensorRows.map(([name, field, unit]) => <tr key={name}>
        <th scope="row">{name}</th><td><code>{field}</code></td><td>{unit}</td>
      </tr>)}</tbody>
    </table>;
  }

  return <section className="system-manual" aria-label={pageName}>
    <header className="manual-header">
      <div className="manual-toolbar">
        <div className="manual-location">
          <Icon name="home" />{thai ? 'ระบบโรงงาน' : 'Plant Telemetry'}<span aria-hidden="true">/</span>
          <DashboardSystemMenu<Category> language={language} label={thai ? 'เลือกระบบ' : 'Select system'}
            value={system} options={['edi', 'air']} onChange={next => {
              setSystem(next);
              if (activeId.startsWith('equipment-') || activeId === 'sensors') {
                setActiveId(`equipment-${categories[next].cover}`);
              }
              setQuery('');
            }} />
        </div>
        <div className="manual-toolbar-actions">
          <label className="manual-search"><Icon name="search" />
            <input type="search" value={query} onChange={event => setQuery(event.currentTarget.value)}
              aria-label={thai ? 'ค้นหาในคู่มือ' : 'Search the manual'}
              placeholder={thai ? 'ค้นหาหัวข้อ อุปกรณ์ หรือฟิลด์ MQTT…' : 'Search guides, equipment, or MQTT fields…'} />
          </label>
          <button type="button" className="manual-print-button" onClick={() => window.print()}>
            <Icon name="print" />{thai ? 'พิมพ์ / บันทึก PDF' : 'Print / Save PDF'}
          </button>
        </div>
      </div>
      <p className="manual-badge"><Icon name="book" />{thai ? 'คู่มือการใช้งานและข้อมูลอ้างอิง' : 'User Guide and Reference'}</p>
    </header>

    <div className="manual-content">
      <nav className="manual-equipment-list manual-chapters" aria-label={thai ? 'สารบัญคู่มือ' : 'Manual contents'}>
        <h2>{thai ? 'สารบัญ' : 'Contents'}</h2>
        {groups.map(group => <details key={`${group.id}:${Boolean(normalizedQuery)}`}
          open={Boolean(normalizedQuery) || group.id === visibleGroup?.id}>
          <summary>{group.title}</summary>
          {group.items.map(item => <button type="button" key={item.id}
            aria-current={visibleId === item.id ? 'page' : undefined} onClick={() => showArticle(item.id)}>
            {'image' in item && typeof item.image === 'string' && <img src={item.image} alt="" />}
            <span>{item.label}</span>
          </button>)}
        </details>)}
        {!groups.length && <p role="status">{empty}</p>}
      </nav>
      <article ref={contentRef} className="manual-equipment manual-document" tabIndex={-1}
        aria-label={thai ? 'เนื้อหาคู่มือ' : 'Manual article'}>
        {visibleGroup && <p className="manual-breadcrumb">
          <Icon name="book" />{pageName}<span aria-hidden="true">›</span>{visibleGroup.title}
        </p>}
        {selected && <>        <div className="manual-equipment-hero">
          <img src={equipmentImages[selected.imageId]} alt="" />
          <div><h2>{selected.name[language]}</h2><p>{systemName}</p></div>
        </div>
        <div className="manual-equipment-body">
          <section><h3>{purposeLabel}</h3><p>{selected.purpose[language]}</p></section>
          <section><h3>{monitorLabel}</h3><p>{selected.monitor[language]}</p></section>
          {selected.tags && <section>
            <h3>{tagsLabel}</h3>
            <ul className="manual-tags">{selected.tags.map(tag => <li key={tag}><code>{tag}</code></li>)}</ul>
          </section>}
          {(selected.id === 'edi' || selected.id === 'ediProductTank') && <button type="button" className="manual-model-button"
            onClick={() => onViewEquipment(selected.id === 'edi' ? 'stack' : 'tank')}>
            {thai ? 'เปิดโมเดล 3D' : 'Open 3D model'} <Icon name="external" />
          </button>}
        </div>
        </>}
        {selectedArticle && <div className="manual-article-body">
          <h2>{selectedArticle.title[language]}</h2>
          <p>{selectedArticle.intro[language]}</p>
          <h3>{thai ? 'ขั้นตอน' : 'Steps'}</h3>
          <ol>{selectedArticle.steps.map(step => <li key={step.en}>{step[language]}</li>)}</ol>
          {selectedArticle.example && <pre tabIndex={0}><code>{selectedArticle.example}</code></pre>}
          {selectedArticle.destination && (selectedArticle.destination !== 'simulation' || canSimulate) &&
            <button type="button" className="manual-model-button" onClick={() => {
              if (selectedArticle.destination) onOpenPage(selectedArticle.destination);
            }}>{thai ? 'เปิดหน้าที่เกี่ยวข้อง' : 'Open related page'} <Icon name="external" /></button>}
        </div>}
        {visibleId === 'sensors' && <div className="manual-article-body">
          <h2>{sensorTitle}</h2>
          <p>{thai ? 'เทียบชื่อจุดวัดกับฟิลด์ใน data ชื่อที่คั่นด้วยเครื่องหมาย / คือชื่ออื่นที่ระบบ EDI รองรับตามจุดวัด' : 'Match a measurement to its key inside data. Names separated by / are supported aliases for that measurement.'}</p>
          <div className="manual-table-wrap">{sensorTable()}</div>
        </div>}
        {help && <div className="manual-article-body">
          <h2>{help.title[language]}</h2><p>{help.detail[language]}</p>
        </div>}
      </article>
    </div>

    <div className="manual-print-copy">
      <h1>{pageName}</h1>
      <p>{systemName}</p>
      {articles.map(item => <article key={item.id}>
        <h2>{item.title[language]}</h2><p>{item.intro[language]}</p>
        <ol>{item.steps.map(step => <li key={step.en}>{step[language]}</li>)}</ol>
        {item.example && <pre><code>{item.example}</code></pre>}
      </article>)}
      {system === 'edi' && <><h2>{sensorTitle}</h2>{sensorTable()}</>}
      <h2>{equipmentTitle}</h2>
      {equipment.map(entry => <article key={entry.id}>
        <h2>{entry.name[language]}</h2>
        <p><strong>{purposeLabel}</strong> {entry.purpose[language]}</p>
        <p><strong>{monitorLabel}</strong> {entry.monitor[language]}</p>
        {entry.tags && <p><strong>{tagsLabel}</strong> {entry.tags.join(', ')}</p>}
      </article>)}
      <h2>{troubleshootingTitle}</h2>
      {troubleshooting.map(item => <article key={item.title.en}>
        <h3>{item.title[language]}</h3><p>{item.detail[language]}</p>
      </article>)}
    </div>
  </section>;
}
