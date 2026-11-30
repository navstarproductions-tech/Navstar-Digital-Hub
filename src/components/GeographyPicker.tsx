import { useEffect, useMemo, useState } from 'react';

type GeoRecord = {
  id?: string; level?: number; level_name?: { en?: string; local?: string };
  name?: { en?: string; local?: string } | string; name_en?: string; parent_id?: string;
  parent?: { id?: string } | string; children?: GeoRecord[];
};
type GeoValues = { county: string; subCounty: string; ward: string; division?: string; location: string; subLocation: string };
type Props = {
  county: string; subCounty: string; ward?: string; division?: string; location?: string; subLocation?: string;
  locations?: string[]; subLocations?: string[]; requireAll?: boolean;
  onChange: (values: GeoValues) => void;
};

const countyNames = ['Baringo','Bomet','Bungoma','Busia','Elgeyo-Marakwet','Embu','Garissa','Homa Bay','Isiolo','Kajiado','Kakamega','Kericho','Kiambu','Kilifi','Kirinyaga','Kisii','Kisumu','Kitui','Kwale','Laikipia','Lamu','Machakos','Makueni','Mandera','Marsabit','Meru','Migori','Mombasa','Murang’a','Nairobi','Nakuru','Nandi','Narok','Nyamira','Nyandarua','Nyeri','Samburu','Siaya','Taita-Taveta','Tana River','Tharaka-Nithi','Trans Nzoia','Turkana','Uasin Gishu','Vihiga','Wajir','West Pokot'];

function parseRecords(value: unknown): GeoRecord[] {
  if (!value || typeof value !== 'object') return [];
  const root = value as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<string, unknown>;
  const result: GeoRecord[] = [];
  const seen = new Set<string>();
  const visit = (node: unknown) => {
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (!node || typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    const record = node as GeoRecord;
    if (typeof record.id === 'string' && (record.level !== undefined || record.level_name || record.name || record.name_en)) {
      if (!seen.has(record.id)) { seen.add(record.id); result.push(record); }
    }
    // The directory publishes flat county/subcounty/ward arrays in data.* and
    // also nested children in county records. Walk all nested objects so both
    // API shapes are supported rather than silently returning empty dropdowns.
    for (const [key, child] of Object.entries(obj)) {
      if (key === 'parent' || key === 'ancestors' || key === 'source' || key === 'geo' || key === 'metadata') continue;
      if (Array.isArray(child) || (child && typeof child === 'object')) visit(child);
    }
  };
  visit(data);
  return result;
}
const label = (record: GeoRecord) => typeof record.name === 'string' ? record.name : record.name?.en || record.name_en || record.level_name?.en || '';
const parentId = (record: GeoRecord) => typeof record.parent === 'string' ? record.parent : record.parent?.id || record.parent_id || '';
const level = (record: GeoRecord) => { const raw=String(record.level ?? record.level_name?.en ?? '').toLowerCase(); const numeric=Number(raw); if(Number.isFinite(numeric)&&numeric>0)return numeric; if(raw.includes('sub')&&raw.includes('count'))return 2; if(raw.includes('ward'))return 3; if(raw.includes('count'))return 1; return 0; };

export function GeographyPicker({ county, subCounty, ward = '', division = '', location = '', subLocation = '', locations = [], subLocations = [], requireAll = false, onChange }: Props) {
  const [records, setRecords] = useState<GeoRecord[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [configuredDivisions, setConfiguredDivisions] = useState<string[]>([]);
  const [configuredLocations, setConfiguredLocations] = useState<string[]>([]);
  const [configuredSubLocations, setConfiguredSubLocations] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    fetch('/api/geography').then(response => response.ok ? response.json() as Promise<{divisionOptions?:string[];locationOptions?:string[];subLocationOptions?:string[]}> : null).then(result => { if(active){setConfiguredDivisions(result?.divisionOptions || []);setConfiguredLocations(result?.locationOptions || []);setConfiguredSubLocations(result?.subLocationOptions || []);} }).catch(() => undefined);
    fetch('https://api.openadmindata.org/api/v1/countries/ke.json')
      .then(response => response.ok ? response.json() as Promise<unknown> : Promise.reject(new Error('Geography directory unavailable')))
      .then(data => { if (active) { const parsed = parseRecords(data); setRecords(parsed); setLoadError(parsed.length === 0); } })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, []);

  const countyRecords = useMemo(() => records.filter(record => level(record) === 1), [records]);
  const subCountyRecords = useMemo(() => records.filter(record => level(record) === 2), [records]);
  const wardRecords = useMemo(() => records.filter(record => level(record) === 3), [records]);
  const selectedCounty = countyRecords.find(record => label(record).toLowerCase() === county.toLowerCase());
  const subCounties = subCountyRecords.filter(record => parentId(record) === selectedCounty?.id);
  const selectedSubCounty = subCounties.find(record => label(record).toLowerCase() === subCounty.toLowerCase());
  const wards = wardRecords.filter(record => parentId(record) === selectedSubCounty?.id);
  const manualOption = 'Other / enter manually';
  const divisionSource = configuredDivisions.length ? configuredDivisions : [manualOption];
  const locationSource = locations.length ? locations : configuredLocations.length ? configuredLocations : [manualOption];
  const subLocationSource = subLocations.length ? subLocations : configuredSubLocations.length ? configuredSubLocations : [manualOption];
  const wardLocations = locationSource.map(value => value.split('|').map(part => part.trim())).filter(parts => parts.length > 1 && (!parts[0] || parts[0].toLowerCase() === ward.toLowerCase())).map(parts => parts[parts.length - 1]);
  const configuredWardLocations = wardLocations.length ? wardLocations : locationSource.filter(value => !value.includes('|'));
  const availableLocations = configuredWardLocations.length ? configuredWardLocations : [manualOption];
  const selectedLocation = location.toLowerCase();
  const mappedSubLocations = subLocationSource.map(value => value.split('|').map(part => part.trim())).filter(parts => parts.length > 1 && parts[0].toLowerCase() === selectedLocation).map(parts => parts[parts.length - 1]);
  const configuredMappedSubLocations = mappedSubLocations.length ? mappedSubLocations : subLocationSource.filter(value => !value.includes('|'));
  const availableSubLocations = configuredMappedSubLocations.length ? configuredMappedSubLocations : [manualOption];
  const selectClass = 'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600';
  const update = (patch: Partial<GeoValues>) => onChange({ county, subCounty, ward, division, location, subLocation, ...patch });

  return <div className="grid gap-3 sm:grid-cols-2">
    <div className="space-y-1"><label className="text-sm font-medium">Country</label><select className={selectClass} value="Kenya" disabled><option>Kenya</option></select></div>
    <div className="space-y-1"><label className="text-sm font-medium">County</label><select required={requireAll} className={selectClass} value={county} onChange={event => update({ county: event.target.value, subCounty: '', ward: '', location: '', subLocation: '' })}><option value="">Select county</option>{(countyRecords.length ? countyRecords.map(label) : countyNames).map(name => <option key={name} value={name}>{name}</option>)}</select></div>
    <div className="space-y-1"><label className="text-sm font-medium">Sub-county</label><select required={requireAll} className={selectClass} value={subCounty} disabled={!county || subCounties.length === 0} onChange={event => update({ subCounty: event.target.value, ward: '', location: '', subLocation: '' })}><option value="">Select sub-county</option>{subCounties.map(record => <option key={record.id} value={label(record)}>{label(record)}</option>)}</select></div>
    <div className="space-y-1"><label className="text-sm font-medium">Ward</label><select required={requireAll} className={selectClass} value={ward} disabled={!subCounty || wards.length === 0} onChange={event => update({ ward: event.target.value })}><option value="">Select ward</option>{wards.map(record => <option key={record.id} value={label(record)}>{label(record)}</option>)}</select></div>
    <div className="space-y-1"><label className="text-sm font-medium">Division</label><select required={requireAll} className={selectClass} value={division} disabled={!subCounty} onChange={event => update({ division: event.target.value })}><option value="">Select division</option>{Array.from(new Set([...divisionSource,...(division && !divisionSource.includes(division) ? [division] : [])])).map(value=><option key={value} value={value}>{value}</option>)}</select></div>
    {(division === manualOption || (division && !configuredDivisions.includes(division))) && <input aria-label="Enter division" className={selectClass} placeholder="Type division" value={division === manualOption ? '' : division} onChange={event => update({ division: event.target.value })}/>}
    <div className="space-y-1"><label className="text-sm font-medium">Location</label><select required={requireAll} className={selectClass} value={location} disabled={!ward} onChange={event => update({ location: event.target.value, subLocation: '' })}><option value="">Select location</option>{Array.from(new Set([...availableLocations,...(location && !availableLocations.includes(location) ? [location] : [])])).map(value => <option key={value} value={value}>{value}</option>)}</select></div>
    {(location === manualOption || (location && !availableLocations.includes(location))) && <input aria-label="Enter location" className={selectClass} placeholder="Type location" value={location === manualOption ? '' : location} onChange={event => update({ location: event.target.value })}/>}
    <div className="space-y-1"><label className="text-sm font-medium">Sub-location</label><select required={requireAll} className={selectClass} value={subLocation} disabled={!location} onChange={event => update({ subLocation: event.target.value })}><option value="">Select sub-location</option>{Array.from(new Set([...availableSubLocations,...(subLocation && !availableSubLocations.includes(subLocation) ? [subLocation] : [])])).map(value => <option key={value} value={value}>{value}</option>)}</select></div>
    {(subLocation === manualOption || (subLocation && !availableSubLocations.includes(subLocation))) && <input aria-label="Enter sub-location" className={selectClass} placeholder="Type sub-location" value={subLocation === manualOption ? '' : subLocation} onChange={event => update({ subLocation: event.target.value })}/>}
    {loadError && <p className="text-xs text-amber-700 sm:col-span-2">The live county directory could not be reached. County names remain available; reconnect to load sub-counties and wards.</p>}
    {(!availableLocations.length || !availableSubLocations.length) && <p className="text-xs text-slate-500 sm:col-span-2">Select a configured option, or choose “Other / enter manually” to enter the exact local division, location or sub-location. Administrators can add commonly used choices in Admin Settings → Geography.</p>}
  </div>;
}
