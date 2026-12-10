/**
 * @module js/bmx0ImportPlan
 */
import {HEADERS, EXCLUSIVE, CARRIED} from 'js/bmx0ExportCore';
import {FIELDS, FIELD_DEFINITIONS, INPUT_DEFINITIONS, INPUT_START, MODEL_INDEX} from 'js/bmx0CostingFields';
export {FIELDS};
const pos = name => HEADERS.indexOf(name);
const get = (row, key) => row[pos(key)] || '';
const definition = name => INPUT_DEFINITIONS.find(f => f.name === name);
export function normalize(value, name) {
    const f = definition(name), text = String(value == null ? '' : value).replace(/\r\n?/g, '\n');
    if (!f) { throw new Error('Unknown costing field.'); }
    if (text === '') { return ''; }
    if (f.kind === 'string') {
        if (text.length > (f.maxLength || 128)) { throw new Error(f.label + ' exceeds its maximum length.'); }
        return text;
    }
    if (f.kind === 'boolean') {
        if (/^(true|1)$/i.test(text.trim())) { return 'true'; }
        if (/^(false|0)$/i.test(text.trim())) { return 'false'; }
        throw new Error(f.label + ' must be True or False.');
    }
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text.trim()) || !Number.isFinite(Number(text))) {
        throw new Error(f.label + ' must be a finite number.');
    }
    return String(Number(text));
}
export const normalizeStored = normalize;
function baseline(row, carried) {
    const raw = get(row, carried ? '_CarriedOverBaseline' : '_ExclusiveBaseline');
    if (!raw) { return null; }
    let values;
    try { values = JSON.parse(raw); } catch (error) { throw new Error('Invalid original costing baseline.'); }
    if (!Array.isArray(values) || values.length !== FIELDS.length || values.some(v => typeof v !== 'string')) { throw new Error('Invalid expanded costing baseline.'); }
    return values;
}
const equal = (a, b) => a.every((value, i) => normalize(value, FIELDS[i]) === normalize(b[i], FIELDS[i]));
const equalCostInputs = (a, b) => a.every((value, i) => i === MODEL_INDEX || normalize(value, FIELDS[i]) === normalize(b[i], FIELDS[i]));
function checkModelAssigned(row, projectId) {
    if (row[INPUT_START + MODEL_INDEX] !== projectId || get(row, '_VehicleProjectID') !== projectId || get(row, '_RootProjectID') !== projectId) {
        throw new Error(row[0] + '/' + row[2] + ': Model Assigned is read-only and must equal the level-0 vehicle owning project. Re-export.');
    }
}
export function changedWorkbook(book) {
    const projectId = book.metadata.get('RootProjectID') || '';
    const lovProperties = new Set();
    const rows = book.rows.filter(row => {
        checkModelAssigned(row, projectId);
        const carried = get(row, '_RelationInternalName') === CARRIED;
        const original = baseline(row, carried), edited = row.slice(INPUT_START, INPUT_START + FIELDS.length);
        if (!original) {
            if (edited.some((value, index) => index !== MODEL_INDEX && value !== '')) { throw new Error(row[0] + '/' + row[2] + ': costing inputs have no original Form baseline.'); }
            return false;
        }
        // A derived display value alone must never trigger an automatic Form save.
        if (equalCostInputs(edited, original)) { return false; }
        INPUT_DEFINITIONS.forEach((field, index) => {
            if (field.lov && edited[index] !== '' && normalize(edited[index], field.name) !== normalize(original[index], field.name)) { lovProperties.add(field.name); }
        });
        return true;
    });
    return {...book, rows, lovProperties: [...lovProperties]};
}
function sameReadOnlyValue(name, a, b) {
    const field = FIELD_DEFINITIONS[HEADERS.indexOf(name) - 6];
    // Excel may rewrite an unchanged numeric project's XML spelling after saving.
    // Compare its value, preserving the distinction between blank and zero.
    if (field && field.source && field.kind === 'double' && a !== '' && b !== '') {
        const numeric = value => /^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(value) && Number.isFinite(Number(value));
        return numeric(a) && numeric(b) && Number(a) === Number(b);
    }
    return a === b;
}
export function buildImportPlan(book, live) {
    if (book.metadata.get('RootRevisionUID') !== live.root.revisionUid || book.metadata.get('RootItemID') !== live.root.id || book.metadata.get('RootRevision') !== live.root.revision) { throw new Error('Workbook belongs to a different root revision.'); }
    if (!book.rows.length) { throw new Error('Keep at least one data row to import.'); }
    const byItemRevision = new Map();
    const key = row => JSON.stringify([row[0], row[2]]);
    for (const row of live.rows) {
        const k = key(row);
        if (!byItemRevision.has(k)) { byItemRevision.set(k, []); }
        byItemRevision.get(k).push(row);
    }
    const proposals = new Map();
    const immutable = HEADERS.slice(0, INPUT_START).concat(['_ItemUID','_RevisionUID','_RootRevisionUID','_ProjectUID','_RootProjectUID','_RelationInternalName','_RowRole','_ExclusiveFormUID','_CarriedOverFormUID','_ActualCostingRelations','_Validation','_CostingValidation','_PLMXMLRevisionUID','_RootProjectID','_ProjectSource','_CarryoverHistoryUID','_CarryoverHistorySequence','_VehicleProjectID']);
    let changedRows = 0, skippedRows = 0;
    for (const row of book.rows) {
        const label = row[0] + '/' + row[2];
        try {
            if (get(row, '_RootRevisionUID') !== book.metadata.get('RootRevisionUID') || get(row, '_RootOccurrenceUID') !== book.metadata.get('RootOccurrenceUID')) { throw new Error('Root metadata was altered.'); }
            const matches = byItemRevision.get(key(row)) || [];
            if (!matches.length) { throw new Error('Exported Item ID/revision is not in the current configured BOM. Re-export.'); }
            const revisions = new Set(matches.map(candidate => get(candidate, '_RevisionUID')));
            if (revisions.size !== 1 || !revisions.has(get(row, '_RevisionUID'))) { throw new Error('Item ID/revision identity is ambiguous or changed.'); }
            const current = matches[0];
            for (const name of immutable) { if (!sameReadOnlyValue(name, get(row,name), get(current,name))) { throw new Error('Read-only value or server context changed: ' + name + '. Re-export.'); } }
            checkModelAssigned(row, get(current, '_VehicleProjectID'));
            const relation = get(current, '_RelationInternalName'), carried = relation === CARRIED, valid = carried || relation === EXCLUSIVE;
            const original = baseline(row, carried), edited = row.slice(INPUT_START, INPUT_START + FIELDS.length);
            if (!original) { if (edited.some((v,i) => i !== MODEL_INDEX && v !== '')) { throw new Error('Cannot enter costs without a valid attached form.'); } skippedRows++; continue; }
            if (equalCostInputs(edited,original)) { skippedRows++; continue; }
            if (!valid || get(current, '_Validation').startsWith('REVIEW_')) { throw new Error('Assign a valid owning project before importing costs.'); }
            const desired = edited.map((v,i) => normalize(v,FIELDS[i]));
            for (let i=0;i<FIELDS.length;i++) {
                const f=INPUT_DEFINITIONS[i];
                if (f.required && desired[i].trim() === '') { throw new Error(f.label + ' is required by the Teamcenter model.'); }
                if (carried && !f.carryover && edited[i] !== original[i]) { throw new Error(f.label + ' is Exclusive only.'); }
                if (f.lov && !f.suggestive && desired[i] && desired[i] !== normalize(original[i],f.name) && !(live.lovs[f.name] || []).includes(desired[i])) { throw new Error(f.label + ' is not in the current Teamcenter LOV.'); }
            }
            if (!get(current,'_VehicleProjectID') || desired[MODEL_INDEX] !== get(current,'_VehicleProjectID')) { throw new Error('Model Assigned must match the level-0 vehicle project.'); }
            if (equal(desired,original)) { skippedRows++; continue; }
            const actual=baseline(current,carried);
            if (!actual || !equal(original,actual)) { throw new Error('Costing changed after export. Re-export to avoid overwriting newer values.'); }
            const flags=get(current,'_CostingValidation');
            if (flags !== 'OK') { throw new Error('Costing attachment or field validation requires review: '+flags); }
            const formUid=get(current,carried?'_CarriedOverFormUID':'_ExclusiveFormUID');
            if (!formUid) { throw new Error('Selected costing form is missing.'); }
            const proposal={formUid,revisionUid:get(current,'_RevisionUID'),relation,expected:original.map((v,i)=>normalize(v,FIELDS[i])),desired,historyUid:get(current,'_CarryoverHistoryUID'),historySequence:get(current,'_CarryoverHistorySequence'),vehicleProjectId:get(current,'_VehicleProjectID'),changedFields:FIELDS.filter((f,i)=>desired[i]!==normalize(original[i],f)),label};
            const previous=proposals.get(formUid);
            if (previous && (previous.revisionUid!==proposal.revisionUid || previous.relation!==relation || !equal(previous.desired,desired))) { throw new Error('Repeated form has conflicting edits.'); }
            proposals.set(formUid,proposal);changedRows++;
        } catch (error) { throw new Error(label+': '+error.message); }
    }
    return {updates:[...proposals.values()],changedRows,skippedRows};
}
export default {buildImportPlan,normalize,FIELDS};
