/**
 * @module js/bmx0NativeAuditHistory
 */
/** Project costing from native Teamcenter Audit. */
import soa from 'soa/kernel/soaService';
import dm from 'soa/dataManagementService';
import cdm from 'soa/kernel/clientDataModel';
import {HEADERS, CARRIED} from 'js/bmx0ExportCore';
import {FIELDS, MODEL_INDEX, INPUT_START, INPUT_DEFINITIONS, blankValues} from 'js/bmx0CostingFields';
const PAGE_SIZE = 50;
const MAX_PAGES = 1000;
const NULL_STATE = 'p99_CostNullState';
// Absence is captured at save time by native Audit. Never infer it from zero.
// Older records have no metadata: keep their recorded values unchanged.
export function restoreAuditEmptyValues(values, state) {
    if (values.length !== 33 || values.some(value => typeof value !== 'string')) {
        throw new Error('Native Audit input schema does not match absence metadata.');
    }
    if (state === '') { return values.slice(); }
    if (!/^P99C1:[01]{33}$/.test(state)) { throw new Error('Native Audit absence metadata is invalid.'); }
    return values.map((value, index) => state[index + 6] === '1' ? '' : value);
}

function checked(response, label) {
    const data = response && (response.ServiceData || response.serviceData || response);
    if (!response || data && data.partialErrors && data.partialErrors.length) {
        throw new Error(label + ' failed. Partial audit results cannot be used for costing.');
    }
    return response;
}
async function post(service, operation, input, label) {
    try { return checked(await soa.post(service, operation, input), label); }
    catch (error) { throw new Error(label + ': ' + (error && error.message || String(error))); }
}
function scalar(object, name) {
    const prop = object && object.props && object.props[name];
    if (!prop || prop.hasReadAccess === false || !Array.isArray(prop.dbValues) || prop.dbValues.length > 1) { throw new Error('Cannot read native Audit property ' + name); }
    return prop.dbValues.length && prop.dbValues[0] != null ? String(prop.dbValues[0]) : '';
}
// Use the same relation/object-set provider advertised by the live P99 XRT.
// Project filtering is performed on loaded Audit values, not a long-string query.
export function auditPageInput(revisionUid, startIndex = 0, pageSize = PAGE_SIZE) {
    if (!revisionUid) { throw new Error('Native Audit lookup requires an Item Revision UID.'); }
    return {
        columnConfigInput: {clientName: 'AWClient', clientScopeURI: 'objSetSrc_RNf12c4St1uTsB', operationType: 'as_configured'},
        inflateProperties: true,
        searchInput: {
            columnFilters: [], maxToLoad: pageSize, maxToReturn: pageSize,
            providerName: 'Awp0ObjectSetRowProvider',
            searchCriteria: {
                objectSet: 'GRM(P99_CP_Model1_CarryOverRel,P99_CostingForm).fnd0GeneralAuditLogs',
                parentUid: revisionUid,
                'ActiveWorkspace:Location': 'com.siemens.splm.clientfx.tcui.xrt.showObjectLocation',
                'ActiveWorkspace:SubLocation': 'com.siemens.splm.client.occmgmt:OccurrenceManagementSubLocation',
                isRedLineMode: ''
            },
            searchSortCriteria: [{fieldName: 'fnd0LoggedDate', sortDirection: 'DESC'}], startIndex
        }
    };
}
async function readPage(revisionUid, startIndex, pageSize = PAGE_SIZE) {
    const response = await post('Internal-AWS2-2019-06-Finder', 'performSearchViewModel4',
        auditPageInput(revisionUid, startIndex, pageSize), 'Native Audit history table');
    let items;
    try { items = typeof response.searchResultsJSON === 'string' && response.searchResultsJSON ? JSON.parse(response.searchResultsJSON) : response.searchResultsJSON; }
    catch { throw new Error('Native Audit history returned invalid row JSON.'); }
    const total = response.totalFound;
    items = items && !Array.isArray(items) ? items.objects : items;
    if (total === 0 && (items == null || items === '')) { items = []; }
    if (!Number.isSafeInteger(total) || total < 0 || !Array.isArray(items) || items.length > pageSize ||
        items.some(item => !item || typeof item.uid !== 'string' || !item.uid)) {
        throw new Error('Native Audit history returned an incomplete result/count.');
    }
    const uids = items.map(item => item.uid);
    if (new Set(uids).size !== uids.length || startIndex + uids.length > total || !uids.length && startIndex < total) {
        throw new Error('Native Audit history paging did not make progress.');
    }
    return {uids, total, modelObjects: response.ServiceData && response.ServiceData.modelObjects || {}};
}
export async function preflightNativeAudit(revisionUid) {
    // One row is sufficient to test provider availability before expensive BOM work.
    await readPage(revisionUid, 0, 1);
}
async function unwrapAuditRows(uids, revisionUid, freshObjects) {
    if (!uids.length) { return []; }
    const fresh = uids.map(uid => freshObjects[uid]);
    if (fresh.every(obj => obj && obj.type === 'Awp0XRTObjectSetRow' && obj.props && obj.props.awp0Primary && obj.props.awp0Secondary)) {
        return fresh.map(obj => {
            if (scalar(obj, 'awp0Primary') !== revisionUid || !scalar(obj, 'awp0Secondary')) { throw new Error('Native Audit table row has an incorrect parent or missing record.'); }
            return scalar(obj, 'awp0Secondary');
        });
    }
    await post('Core-2007-09-DataManagement', 'loadObjects', {uids}, 'Load native Audit table rows');
    const wrappers = uids.map(uid => cdm.getObject(uid));
    if (wrappers.some(obj => !obj || obj.type !== 'Awp0XRTObjectSetRow')) {
        throw new Error('Expected native Audit table row wrappers.');
    }
    const response = await dm.getPropertiesUnchecked(wrappers, ['awp0Primary', 'awp0Secondary']);
    if (response) { checked(response, 'Read native Audit table rows'); }
    return wrappers.map(obj => {
        if (scalar(obj, 'awp0Primary') !== revisionUid || !scalar(obj, 'awp0Secondary')) {
            throw new Error('Native Audit table row has an incorrect parent or missing record.');
        }
        return scalar(obj, 'awp0Secondary');
    });
}
export function selectProjectHistory(rows, projectId, formUid) {
    let latest;
    for (const row of rows) {
        if (row.formUid !== formUid || row.event !== '__Modify' || row.values[MODEL_INDEX] !== projectId ||
            !Number.isFinite(row.time) || !Number.isSafeInteger(row.sequenceId) || row.sequenceId < 0 ||
            row.values.length !== FIELDS.length || row.values.some(v => typeof v !== 'string')) {
            throw new Error('Native Audit record has an incorrect scope, incomplete values or invalid ordering.');
        }
        if (latest && latest.time === row.time && latest.sequenceId === row.sequenceId && latest.uid !== row.uid) {
            throw new Error('Native Audit records have an ambiguous latest order.');
        }
        if (!latest || row.time > latest.time || row.time === latest.time && row.sequenceId > latest.sequenceId) { latest = row; }
    }
    return latest || {uid: '', sequence: '', values: blankValues()};
}
async function readRows(uids) {
    const rows = [];
    for (let offset = 0; offset < uids.length; offset += 100) {
        const batch = uids.slice(offset, offset + 100);
        // Load each Audit batch before requesting its properties.
        if (batch.some(uid => !cdm.getObject(uid))) {
            // eslint-disable-next-line no-await-in-loop
            await post('Core-2007-09-DataManagement', 'loadObjects', {uids: batch}, 'Load native Audit records');
        }
        // The standard data-management wrapper may resolve without a value on
        // success. Rejections/partial errors fail; every CDM field is checked.
        // This property read depends on the preceding load of the same batch.
        // eslint-disable-next-line no-await-in-loop
        const response = await dm.getPropertiesUnchecked(batch.map(uid => cdm.getObject(uid) || {uid, type: 'Fnd0GeneralAudit'}),
            ['fnd0Object', 'fnd0EventTypeName', 'fnd0LoggedDate', NULL_STATE, ...FIELDS]);
        if (response) { checked(response, 'Read native Audit fields'); }
        for (const uid of batch) {
            const obj = cdm.getObject(uid);
            if (!obj || obj.type !== 'Fnd0GeneralAudit') { throw new Error('Expected native General Audit.'); }
            const date = scalar(obj, 'fnd0LoggedDate');
            rows.push({uid, formUid: scalar(obj, 'fnd0Object'), event: scalar(obj, 'fnd0EventTypeName'), time: Date.parse(date), date,
                sequenceId: 0, sequence: date, values: restoreAuditEmptyValues(FIELDS.map(name => scalar(obj, name)), scalar(obj, NULL_STATE))
                    .map((value, index) => INPUT_DEFINITIONS[index].carryover ? value : '')});
        }
    }
    return rows;
}
export async function readCarryoverHistory(costing, projectId) {
    const result = new Map();
    if (!projectId) {
        for (const relations of costing.values()) {
            for (const form of relations.get(CARRIED) || []) { result.set(form.uid, {uid: '', sequence: '', values: blankValues('')}); }
        }
        return result;
    }
    async function readRevision(revisionUid, relations) {
        const forms = new Set((relations.get(CARRIED) || []).map(form => form.uid));
        if (!forms.size) { return; }
        const allRows = [], seenRows = new Set(), seenAudit = new Set();
        let first, offset = 0, complete = false;
        for (let page = 0; page < MAX_PAGES; page++) {
            // Subsequent pages depend on the previous count and returned row count.
            // eslint-disable-next-line no-await-in-loop
            const current = await readPage(revisionUid, offset);
            if (!first) { first = current; }
            if (current.total !== first.total || current.uids.some(uid => seenRows.has(uid))) {
                throw new Error('Native Audit history changed during paging. Please export again.');
            }
            current.uids.forEach(uid => seenRows.add(uid));
            // Unwrap before reading the actual native Audit objects.
            // eslint-disable-next-line no-await-in-loop
            const auditUids = await unwrapAuditRows(current.uids, revisionUid, current.modelObjects);
            if (auditUids.some(uid => seenAudit.has(uid)) || new Set(auditUids).size !== auditUids.length) {
                throw new Error('Native Audit history returned duplicate records.');
            }
            auditUids.forEach(uid => seenAudit.add(uid));
            // eslint-disable-next-line no-await-in-loop
            const rows = await readRows(auditUids);
            for (const row of rows) {
                if (!Number.isFinite(row.time) || row.formUid && !forms.has(row.formUid)) {
                    throw new Error('Native Audit history has an invalid date or unexpected source Form.');
                }
                if (forms.has(row.formUid) && row.event === '__Modify' && row.values[MODEL_INDEX] === projectId) { allRows.push(row); }
            }
            offset += current.uids.length;
            if (offset === current.total) { complete = true; break; }
        }
        if (!complete) { throw new Error('Native Audit history exceeded its paging limit. No partial costs can be exported.'); }
        if (offset > PAGE_SIZE) {
            // Detect a new save shifting rows while the history was paged.
            const again = await readPage(revisionUid, 0);
            if (again.total !== first.total || JSON.stringify(again.uids) !== JSON.stringify(first.uids)) {
                throw new Error('Native Audit history changed during retrieval. Please export again.');
            }
        }
        for (const formUid of forms) {
            const matching = allRows.filter(row => row.formUid === formUid);
            const newest = Math.max(...matching.map(row => row.time));
            const selected = selectProjectHistory(matching.filter(row => row.time === newest), projectId, formUid);
            if (result.has(formUid) && JSON.stringify(result.get(formUid)) !== JSON.stringify(selected)) {
                throw new Error('Shared costing Form history changed during retrieval. Please export again.');
            }
            result.set(formUid, selected);
        }
    }
    const entries = [...costing].filter(([, relations]) => (relations.get(CARRIED) || []).length);
    let cursor = 0, failure;
    async function worker() {
        while (!failure && cursor < entries.length) {
            const [revisionUid, relations] = entries[cursor++];
            try {
                // Each worker pages one revision sequentially; at most three revisions run together.
                // eslint-disable-next-line no-await-in-loop
                await readRevision(revisionUid, relations);
            } catch (error) { failure = failure || error; }
        }
    }
    // Drain in-flight reads before reporting an error or releasing the operation lock.
    await Promise.all(Array.from({length: Math.min(3, entries.length)}, () => worker()));
    if (failure) { throw failure; }
    return result;
}
export function applyCarryoverHistory(rows, history, projectId) {
    const pos = name => HEADERS.indexOf(name);
    return rows.map(source => {
        const row = [...source], carried = row[pos('_RelationInternalName')] === CARRIED;
        const formUid = row[pos('_CarriedOverFormUID')], selected = carried && formUid && history.get(formUid);
        if (carried && formUid && !selected) { throw new Error('Carryover native Audit history was not resolved.'); }
        if (carried) {
            const values = selected ? selected.values : blankValues();
            row.splice(INPUT_START, FIELDS.length, ...values);
            row[pos('_CarriedOverBaseline')] = formUid ? JSON.stringify(values) : '';
        }
        row.push(selected ? selected.uid : '', selected ? String(selected.sequence) : '', projectId || '');
        return row;
    });
}
export default {readCarryoverHistory, applyCarryoverHistory, selectProjectHistory};
