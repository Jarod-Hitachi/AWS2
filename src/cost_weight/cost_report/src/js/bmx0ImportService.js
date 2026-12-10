/**
 * @module js/bmx0ImportService
 */
import {MODEL_INDEX, INPUT_DEFINITIONS} from 'js/bmx0CostingFields';

import soa from 'soa/kernel/soaService';
import cdm from 'soa/kernel/clientDataModel';
import messaging from 'js/messagingService';
import {readCostingWorkbook} from 'js/bmx0WorkbookReader';
import {buildImportPlan, changedWorkbook, normalizeStored, FIELDS} from 'js/bmx0ImportPlan';
import {readCarryoverHistory} from 'js/bmx0NativeAuditHistory';
import {CARRIED} from 'js/bmx0ExportCore';
import {readConfiguredBom, assertContextUnchanged, beginOperation, endOperation} from 'js/bmx0ExportService';
let choosing = false;
function errors(response) {
    const data = response && (response.ServiceData || response.serviceData || response);
    return data && data.partialErrors ? data.partialErrors.flatMap(part => (part.errorValues || []).map(e => e.message)).filter(Boolean) : [];
}
function values(uid) {
    const object = cdm.getObject(uid);
    return FIELDS.map(name => {
        const property = object && object.props && object.props[name];
        if (!property || !Array.isArray(property.dbValues) || property.dbValues.length > 1) { throw new Error('Could not read current form property ' + name + '.'); }
        return normalizeStored(property.dbValues.length ? property.dbValues[0] : '', name);
    });
}
export function historyForUpdates(historyCosting, updates) {
    const wanted = new Set(updates.filter(update => update.relation === CARRIED).map(update => update.formUid));
    return new Map([...historyCosting].map(([revisionUid, relations]) => [revisionUid,
        new Map([[CARRIED, (relations.get(CARRIED) || []).filter(form => wanted.has(form.uid))]])])
        .filter(([, relations]) => relations.get(CARRIED).length));
}
export async function applyImportPlan(plan, commandContext, state, onWriteAttempt = () => {}) {
    if (!plan.updates.length) { return {verified: 0, unverified: 0, writesAttempted: false, errors: []}; }
    assertContextUnchanged(commandContext, state);
    const formUids = plan.updates.map(update => update.formUid);
    // Fresh field check immediately before the batch, not just the earlier PLMXML read.
    const readInput = {objects: formUids.map(uid => ({uid, type: 'P99_CostingForm'})), attributes: FIELDS};
    const initialRead = await soa.post('Core-2006-03-DataManagement', 'getProperties', readInput);
    const readErrors = errors(initialRead);
    if (readErrors.length) { throw new Error('Pre-write read failed: ' + readErrors.join('; ')); }
    const writeBaselines = new Map();
    const updateHistoryCosting = historyForUpdates(state.historyCosting, plan.updates);
    const freshHistory = await readCarryoverHistory(updateHistoryCosting, state.root.projectIds[0] || '');
    for (const update of plan.updates) {
        const vehicleProject = state.root.projectIds[0] || '';
        if (!vehicleProject || update.vehicleProjectId !== vehicleProject || update.desired[MODEL_INDEX] !== vehicleProject) {
            throw new Error(update.label + ': Model Assigned must equal the current level-0 vehicle owning project. No updates were sent.');
        }
        const current = values(update.formUid);
        writeBaselines.set(update.formUid, current);
        if (update.relation === CARRIED) {
            const selected = freshHistory.get(update.formUid);
            if (!selected || selected.uid !== update.historyUid || String(selected.sequence) !== update.historySequence ||
                selected.values.some((value, i) => normalizeStored(value, FIELDS[i]) !== update.expected[i])) {
                throw new Error(update.label + ': vehicle-project history changed during validation. Re-export. No updates were sent.');
            }
            if (!update.vehicleProjectId || update.desired[MODEL_INDEX] !== update.vehicleProjectId) { throw new Error('Carryover project context is missing or changed.'); }
            continue;
        }
        if (current.some((value, i) => value !== update.expected[i])) { throw new Error(update.label + ': form changed during validation. No updates were sent.'); }
    }
    assertContextUnchanged(commandContext, state);
    if (state.validateAttachments) { await state.validateAttachments(); }
    // A carryover save writes all applicable persistent values from this project's history/edited row.
    // Never retain a nullable or unedited value from another project's latest form.
    const info = plan.updates.map(update => ({object: {uid: update.formUid, type: 'P99_CostingForm'},
        vecNameVal: (update.relation === CARRIED ? INPUT_DEFINITIONS.filter(f => f.carryover).map(f => f.name) : update.changedFields).map(name => {
            const value = update.desired[FIELDS.indexOf(name)];
            return {name, values: value === '' ? [] : [value]};
        })}));
    const lastRead = await soa.post('Core-2006-03-DataManagement', 'getProperties', readInput);
    if (errors(lastRead).length) { throw new Error('Final form read failed. No updates were sent.'); }
    for (const update of plan.updates) {
        if (values(update.formUid).some((value, i) => value !== writeBaselines.get(update.formUid)[i])) {
            throw new Error(update.label + ': form changed during validation. No updates were sent.');
        }
    }
    let response, writeError = '';
    onWriteAttempt();
    try { response = await soa.post('Core-2010-09-DataManagement', 'setProperties', {info, options: []}); }
    catch (error) { writeError = error.message || String(error); }
    const result = {verified: 0, unverified: 0, writesAttempted: true, errors: errors(response), details: []};
    if (writeError) { result.errors.push(writeError); }
    try {
        const reread = await soa.post('Core-2006-03-DataManagement', 'getProperties', readInput);
        const readBackErrors = errors(reread);
        if (readBackErrors.length) { throw new Error(readBackErrors.join('; ')); }
        const savedHistory = await readCarryoverHistory(updateHistoryCosting, state.root.projectIds[0] || '');
        for (const update of plan.updates) {
            let confirmed = false;
            try {
                confirmed = values(update.formUid).every((value, i) => value === update.desired[i]);
                if (update.relation === CARRIED) {
                    const saved = savedHistory.get(update.formUid);
                    confirmed = confirmed && !!saved && saved.values.every((value, i) => normalizeStored(value, FIELDS[i]) === update.desired[i]);
                    if (!confirmed) { result.errors.push(update.label + ': saved carryover project history could not be verified.'); }
                }
            }
            catch (error) { result.errors.push(update.label + ': ' + error.message); }
            if (confirmed) { result.verified++; } else { result.unverified++; }
            result.details.push({item: update.label, relation: update.relation, formUid: update.formUid, verified: confirmed});
        }
    } catch (error) {
        result.unverified = plan.updates.length;
        result.errors.push('Could not verify saved form data: ' + error.message);
    }
    return result;
}
export async function importFile(file, commandContext) {
    let lease;
    let sent = false;
    const started = Date.now();
    let checkpoint = started;
    const timing = phase => { const now = Date.now(); console.info('[Costing import] ' + phase + ': ' + (now - checkpoint) + ' ms; total ' + (now - started) + ' ms'); checkpoint = now; };
    try {
        lease = beginOperation('Import');
        const parsed = await readCostingWorkbook(file);
        const book = changedWorkbook(parsed);
        timing('Read workbook and identify edited rows');
        if (!book.rows.length) { messaging.showInfo('No costing changes found. No Teamcenter updates were sent.'); return {verified: 0, unverified: 0, writesAttempted: false}; }
        const targetCount = new Set(book.rows.map(row => row[0] + '/' + row[2])).size;
        messaging.showInfo('Checking ' + targetCount + ' edited Item Revision(s). Verifying BOM membership, projects and target Form values...');
        const live = await readConfiguredBom(commandContext, book);
        timing('BOM membership and target costing/history reads');
        const plan = buildImportPlan(book, live);
        timing('Validate edited rows');
        if (!plan.updates.length) { messaging.showInfo('No costing changes found. No Teamcenter updates were sent.'); return {verified: 0, unverified: 0, writesAttempted: false}; }
        const result = await applyImportPlan(plan, commandContext, live, () => { sent = true; });
        timing('Save and verify changed Forms');
        if (result.unverified || result.errors.length) {
            messaging.showError('Import needs review: ' + result.verified + '/' + plan.updates.length + ' form(s) verified. Some changes may already have been saved. Re-export before retrying. ' + result.errors.join('; '));
        } else { messaging.showInfo('Import completed: ' + result.verified + ' unique costing form(s) updated and verified. Only the relation selected by the rechecked Type was updated.'); }
        return result;
    } catch (error) {
        messaging.showError((sent ? 'Import needs review; an update request was sent and some changes may be saved. Re-export before retrying: ' : 'Import stopped before sending updates: ') + (error.message || String(error)));
        return {verified: 0, unverified: 0, writesAttempted: sent, errors: [error.message || String(error)]};
    } finally { endOperation(lease); }
}
function selectFile() {
    return new Promise(resolve => {
        const input = document.createElement('input');
        input.type = 'file'; input.accept = '.xlsx'; input.style.display = 'none';
        const finish = file => { input.remove(); resolve(file); };
        input.addEventListener('change', () => finish(input.files && input.files[0] || null), {once: true});
        input.addEventListener('cancel', () => finish(null), {once: true});
        document.body.appendChild(input); input.click();
    });
}
export async function importBom(commandContext) {
    if (choosing) { messaging.showInfo('An import file selection is already open.'); return; }
    choosing = true;
    try { const file = await selectFile(); if (file) { return await importFile(file, commandContext); } }
    finally { choosing = false; }
}
export default {importBom, importFile, applyImportPlan};
