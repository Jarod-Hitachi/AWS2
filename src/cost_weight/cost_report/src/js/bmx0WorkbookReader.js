/**
 * @module js/bmx0WorkbookReader
 */
import JSZip from 'jszip';
import {HEADERS} from 'js/bmx0ExportCore';
import {SCHEMA_VERSION} from 'js/bmx0CostingFields';
import {TEMPLATE_ORDER, TEMPLATE_LABEL_HEADERS, templateCanonical} from 'js/bmx0WorkbookTemplate';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const nodes = (element, name) => Array.from(element.getElementsByTagNameNS(NS, name));
function parse(text) {
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) { throw new Error('Workbook XML contains an unsupported DTD/entity declaration.'); }
    const dom = new DOMParser().parseFromString(text, 'application/xml');
    if (dom.getElementsByTagName('parsererror').length) { throw new Error('Invalid workbook XML.'); }
    return dom;
}
function index(address) {
    const match = /^([A-Z]+)[1-9][0-9]*$/.exec(address);
    if (!match) { throw new Error('Invalid cell reference.'); }
    return Array.from(match[1]).reduce((number, ch) => number * 26 + ch.charCodeAt(0) - 64, 0) - 1;
}
async function readSheet(zip, part, strings) {
    const entry = zip.file(part);
    if (!entry) { throw new Error('Required worksheet is missing: ' + part); }
    const text = await entry.async('string');
    if (text.length > 100000000) { throw new Error('Worksheet exceeds the import size limit.'); }
    const dom = parse(text), output = [];
    for (const row of nodes(dom, 'row')) {
        const values = [], seen = new Set();
        for (const cell of nodes(row, 'c')) {
            const col = index(cell.getAttribute('r'));
            if (col > 1000 || seen.has(col)) { throw new Error('Unexpected or duplicate worksheet column.'); }
            seen.add(col);
            if (nodes(cell, 'f').length) { throw new Error('Formula cells are not supported. Enter final costing values instead of formulas.'); }
            const kind = cell.getAttribute('t');
            if (kind === 'e') { throw new Error('Workbook contains an Excel error cell.'); }
            const raw = nodes(cell, 'v')[0];
            let value = raw ? raw.textContent : '';
            if (kind === 's') {
                const shared = Number(value);
                if (!Number.isInteger(shared) || shared < 0 || shared >= strings.length) { throw new Error('Invalid shared string reference.'); }
                value = strings[shared];
            } else if (kind === 'inlineStr') { value = nodes(cell, 't').map(t => t.textContent).join(''); }
            else if (kind === 'b') { if (value !== '1' && value !== '0') { throw new Error('Invalid boolean cell.'); } value = value === '1' ? 'True' : 'False'; }
            else if (kind && !['n', 'str'].includes(kind)) { throw new Error('Unsupported Excel cell type: ' + kind); }
            values[col] = value;
        }
        if (values.some(value => value !== '')) { output.push(values); }
    }
    return output;
}
export async function readCostingWorkbook(file) {
    if (!file || !/\.xlsx$/i.test(file.name) || file.size > 50000000) { throw new Error('Choose an .xlsx export smaller than 50 MB.'); }
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const wb = zip.file('xl/workbook.xml'), rel = zip.file('xl/_rels/workbook.xml.rels');
    if (!wb || !rel) { throw new Error('The file is not a valid Excel workbook.'); }
    const workbook = parse(await wb.async('string')), relationships = parse(await rel.async('string'));
    const targets = new Map();
    for (const relationship of Array.from(relationships.getElementsByTagNameNS('http://schemas.openxmlformats.org/package/2006/relationships', 'Relationship'))) {
        if (relationship.getAttribute('TargetMode') === 'External') { continue; }
        const target = relationship.getAttribute('Target');
        if (target.includes('..') || target.includes('\\')) { throw new Error('Unsupported workbook relationship path.'); }
        targets.set(relationship.getAttribute('Id'), target.startsWith('/') ? target.slice(1) : 'xl/' + target);
    }
    const sheetParts = new Map();
    for (const sheet of nodes(workbook, 'sheet')) {
        const name = sheet.getAttribute('name');
        if (sheetParts.has(name)) { throw new Error('Duplicate sheet name.'); }
        sheetParts.set(name, targets.get(sheet.getAttributeNS(RELNS, 'id')));
    }
    if (!sheetParts.get('Export_Info')) { throw new Error('Choose a Teamcenter-generated costing export. The client example is a layout reference and has no import identities.'); }
    const strings = zip.file('xl/sharedStrings.xml') ? nodes(parse(await zip.file('xl/sharedStrings.xml').async('string')), 'si').map(item => nodes(item, 't').map(t => t.textContent).join('')) : [];
    const info = await readSheet(zip, sheetParts.get('Export_Info'), strings), metadata = new Map();
    for (const row of info.slice(1)) { if (!row[0] || metadata.has(row[0])) { throw new Error('Invalid or duplicate export metadata.'); } metadata.set(row[0], row[1] || ''); }
    const schema = metadata.get('SchemaVersion');
    if (schema !== SCHEMA_VERSION) { throw new Error('Export a new workbook using the current costing template.'); }
    const main = 'ExcelTemplate';
    if (!sheetParts.get(main)) { throw new Error('The original costing worksheet must be preserved.'); }
    const raw = await readSheet(zip, sheetParts.get(main), strings);
    const order = TEMPLATE_ORDER;
    {
        if (!raw.length || raw[0].length !== HEADERS.length || TEMPLATE_LABEL_HEADERS.some((header,c) => (raw[0][c] || '') !== header)) {
            throw new Error('Client template headings were changed. Export a fresh workbook.');
        }
    }
    const source = raw.slice(1).filter(row => row.some(value => value !== ''));
    const rows = source.map(row => {
        const canonicalRow = HEADERS.map(() => '');
        order.forEach((canonical, physical) => { const value = row[physical] === undefined ? '' : row[physical]; canonicalRow[canonical] = templateCanonical(value, canonical); });
        return canonicalRow;
    });
    if (source.some(row => row.slice(HEADERS.length).some(value => value !== ''))) { throw new Error('Extra data columns are not supported.'); }
    {
        if (!sheetParts.get('Project_Settings')) { throw new Error('The read-only Project_Settings worksheet must be preserved.'); }
        const actual = await readSheet(zip, sheetParts.get('Project_Settings'), strings);
        let expected;
        try { expected = JSON.parse(metadata.get('ProjectSettingsBaseline')); } catch (error) { throw new Error('Original project settings metadata is missing. Re-export.'); }
        if (!Array.isArray(expected) || !expected.length || expected.some(row => !Array.isArray(row))) { throw new Error('Invalid original project settings.'); }
        const same = (a, b, c) => {
            if (c < 2 || a === '' || b === '') return a === b;
            const numeric = v => /^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(v) && Number.isFinite(Number(v));
            return numeric(a) && numeric(b) && Number(a) === Number(b);
        };
        if (actual.length !== expected.length || expected[0].some((v,c) => actual[0]?.[c] !== v) || actual.some(row => row.slice(expected[0].length).some(v => v !== ''))) { throw new Error('Read-only project settings were changed.'); }
        const byId = new Map(actual.slice(1).map(row => [row[0], row]));
        if (byId.size !== expected.length - 1 || expected.slice(1).some(row => !byId.has(row[0]) || row.some((v,c) => !same(String(v ?? ''), String(byId.get(row[0])[c] ?? ''), c)))) { throw new Error('Read-only project settings were changed.'); }
    }
    if (!rows.length) { throw new Error('Keep at least one data row to import.'); }
    if (!/^[1-9][0-9]*$/.test(metadata.get('RowCount') || '') || rows.length > Number(metadata.get('RowCount'))) { throw new Error('Workbook has more rows than the original export.'); }
    return {rows, metadata};
}
export default {readCostingWorkbook};
