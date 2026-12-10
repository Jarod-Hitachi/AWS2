/**
 * @module js/bmx0ExportService
 */
import {resolveProjectSource, PROJECT_POLICY} from 'js/bmx0ProjectSource';
import {PROJECT_DEFINITIONS} from 'js/bmx0CostingFields';
import {PROJECT_FIELDS, SCHEMA_VERSION, INPUT_START, MODEL_INDEX} from 'js/bmx0CostingFields';
import {readCostingLovs} from 'js/bmx0CostingLovs';

import soaSvc from 'soa/kernel/soaService';
import cdm from 'soa/kernel/clientDataModel';
import dm from 'soa/dataManagementService';
import aceGetService from 'js/aceGetService';
import messagingService from 'js/messagingService';
import {retrieveCompleteBom, buildRows, HEADERS} from 'js/bmx0ExportCore';
import {createWorkbook} from 'js/bmx0Workbook';
import {exportCosting} from 'js/bmx0PlmXmlExport';
import {enrichCostingRows} from 'js/bmx0CostingXml';
import {readCarryoverHistory, applyCarryoverHistory, preflightNativeAudit} from 'js/bmx0NativeAuditHistory';
let exporting = false;
let activeOperation;
export function beginOperation(name) {
    if (activeOperation) { throw new Error('An export or import is already running.'); }
    activeOperation = {name};
    return activeOperation;
}
export function endOperation(lease) { if (lease && lease === activeOperation) { activeOperation = undefined; } }
const vals = (obj, key) => obj && obj.props && obj.props[key] && obj.props[key].dbValues || [];
const val = (obj, key) => vals(obj, key)[0] || '';
const validUid = uid => uid && uid !== 'AAAAAAAAAAAAAA';
const unique = values => Array.from(new Set(values.filter(validUid)));
// TC2406 supplies BOM command context directly or inside a context wrapper.
function occurrenceContext(commandContext) {
    return commandContext && (commandContext.occContext || commandContext.context && commandContext.context.occContext);
}
// The current BOM's explicit PWA selection is authoritative. A framework
// base/server notification must not hide a selected root, or replace it with
// a selection from another panel. Explicit secondary actions are rejected.
function primarySelection(commandContext) {
    if (!commandContext) { return undefined; }
    const nested = commandContext.context;
    if (commandContext.selectionData && commandContext.selectionData.source === 'secondary' ||
        nested && nested.selectionData && nested.selectionData.source === 'secondary') { return undefined; }
    const context = occurrenceContext(commandContext);
    const selected = context && context.pwaSelection;
    const selection = commandContext.selectionData || nested && nested.selectionData;
    if (Array.isArray(selected) && selected.length) {
        if (selection && selection.source === 'primary' && selection.selected &&
            (!Array.isArray(selection.selected) || selection.selected.length !== selected.length ||
                selection.selected.some((object, index) => !object || !selected[index] || object.uid !== selected[index].uid))) { return undefined; }
        return {source: 'primary', selected};
    }
    return selection && selection.source === 'primary' ? selection : undefined;
}
const snapshot = ctx => JSON.stringify({currentState: ctx.currentState, configContext: ctx.configContext});
export function assertContextUnchanged(commandContext, state) {
    const ctx = occurrenceContext(commandContext), selection = primarySelection(commandContext);
    if (!ctx || !ctx.topElement || ctx.topElement.uid !== state.rootUid || snapshot(ctx) !== state.initialState ||
        !selection || selection.source !== 'primary' || !selection.selected || selection.selected.length !== 1 || selection.selected[0].uid !== state.rootUid) {
        throw new Error('The selected BOM or its configuration changed. Please try again.');
    }
}
function checkErrors(response) {
    const errors = response && (response.partialErrors || response.ServiceData && response.ServiceData.partialErrors);
    if (errors && errors.length) {
        const details = errors.flatMap(e => (e.errorValues || []).map(v => v.message)).filter(Boolean).join('; ');
        throw new Error(details || 'Teamcenter returned partial errors. No incomplete workbook was downloaded.');
    }
}
async function load(uids, names) {
    const ids = unique(uids);
    for (let i = 0; i < ids.length; i += 150) {
        const objects = ids.slice(i, i + 150).map(uid => cdm.getObject(uid) || {uid, type: 'unknownType'});
        // getProperties skips already-cached values; import classification needs a fresh server read.
        // Refresh property batches sequentially to bound server request load.
        // eslint-disable-next-line no-await-in-loop
        checkErrors(await dm.getPropertiesUnchecked(objects, names));
    }
}
async function fetchStructure(context) {
    const root = context.topElement;
    const rootNode = context.vmc && context.vmc.getLoadedViewModelObjects().find(n => n.uid === root.uid);
    if (!rootNode) { throw new Error('The root BOM row is not available in this table context.'); }
    const input = aceGetService.getExpandBelowSoaInput(rootNode, context,
        {loadTreeHierarchyThreshold: 500, levelsToExpand: -1, scopeForExpandBelow: root.uid});
    return retrieveCompleteBom(rootNode, input, async pageInput => {
        const response = await soaSvc.post('Internal-ActiveWorkspaceBom-2022-06-OccurrenceManagement', 'getOccurrences4', pageInput);
        checkErrors(response);
        return response;
    });
}

async function fetchRecords(ordered) {
    await load(ordered.map(n => n.uid), ['awb0UnderlyingObject']);
    const revForOcc = new Map(ordered.map(n => [n.uid, val(cdm.getObject(n.uid), 'awb0UnderlyingObject')]));
    if (Array.from(revForOcc.values()).some(uid => !validUid(uid))) { throw new Error('A BOM occurrence has no accessible underlying Item Revision.'); }
    await load(Array.from(revForOcc.values()), ['object_name', 'item_revision_id', 'items_tag', PROJECT_POLICY]);
    await load(Array.from(revForOcc.values()).map(uid => val(cdm.getObject(uid), 'items_tag')), ['item_id', 'object_name']);
    const projectUids = [], records = new Map();
    for (const node of ordered) {
        const revisionUid = revForOcc.get(node.uid), revision = cdm.getObject(revisionUid);
        const itemUid = val(revision, 'items_tag'), item = cdm.getObject(itemUid);
        const {projects, conflict, source} = resolveProjectSource(revision, item);
        projectUids.push(...projects);
        records.set(node.uid, {id: val(item, 'item_id'), name: val(item, 'object_name'), revision: val(revision, 'item_revision_id'),
            revisionName: val(revision, 'object_name'), itemUid, revisionUid, projectUids: projects, projectIds: [], projectConflict: conflict,
            projectSource: source});
    }
    const sourceProjectFields = PROJECT_DEFINITIONS.map(f => f.sourceProperty || f.name);
    await load(projectUids, ['project_id', ...sourceProjectFields]);
    for (const record of records.values()) {
        record.projectIds = record.projectUids.map(uid => {
            const id = val(cdm.getObject(uid), 'project_id');
            if (!id) { throw new Error('Assigned project ID could not be read.'); }
            return id;
        });
    }
    for (const record of records.values()) {
        record.projectValues = record.projectUids.length === 1 ? sourceProjectFields.map(name => val(cdm.getObject(record.projectUids[0]), name)) : PROJECT_FIELDS.map(() => '');
    }
    return records;
}
export async function validateImportAttachments(costing) {
    const expected = new Map();
    const relations = ['P99_CP_ExclusivePartRel', 'P99_CP_Model1_CarryOverRel'];
    for (const [revisionUid, attached] of costing) {
        for (const [relation, forms] of attached) { for (const form of forms) {
            if (expected.has(form.uid)) { throw new Error('A target costing Form is shared across attachments. Import stopped.'); }
            expected.set(form.uid, {form, revisionUid, relation});
        } }
    }
    const entries = [...expected];
    for (let offset = 0; offset < entries.length; offset += 100) {
        const batch = entries.slice(offset, offset + 100);
        // Refresh incoming references for each bounded batch; never trust workbook ownership alone.
        // eslint-disable-next-line no-await-in-loop
        const response = await soaSvc.post('Core-2007-09-DataManagement', 'expandGRMRelationsForSecondary', {
            secondaryObjects: batch.map(([, entry]) => ({uid: entry.form.uid, type: entry.form.type})),
            pref: {expItemRev: false, returnRelations: true, info: relations.map(relationTypeName => ({relationTypeName, otherSideObjectTypes: ''}))}
        });
        checkErrors(response);
        if (!response || !Array.isArray(response.output)) { throw new Error('Target Form ownership check returned an invalid response.'); }
        const seen = new Set();
        for (const output of response.output) {
            const uid = output.inputObject && output.inputObject.uid;
            const target = batch.find(([formUid]) => formUid === uid);
            if (!target || seen.has(uid) || !Array.isArray(output.relationshipData)) { throw new Error('Target Form ownership response is incomplete or ambiguous.'); }
            seen.add(uid);
            const references = [];
            for (const relation of output.relationshipData) {
                if (!relations.includes(relation.relationName) || !Array.isArray(relation.relationshipObjects)) { throw new Error('Unexpected costing attachment response.'); }
                for (const reference of relation.relationshipObjects) { references.push({relation: relation.relationName, revisionUid: reference.otherSideObject && reference.otherSideObject.uid}); }
            }
            const owner = target[1];
            if (!references.some(reference => reference.revisionUid === owner.revisionUid && reference.relation === owner.relation)) {
                throw new Error('Target Form ' + uid + ' is no longer attached to revision ' + owner.revisionUid + ' through ' + owner.relation + '. Re-export before importing.');
            }
            if (references.some(reference => !validUid(reference.revisionUid) || reference.relation !== owner.relation)) {
                throw new Error('Target Form ' + uid + ' has an invalid owner or is shared across Exclusive/Carryover relations. Import stopped.');
            }
            // P99 ITEM_copy_rev uses CopyAsReference: another revision of the SAME Item
            // may legitimately refer to this Form. Never extend this to another Item.
            const otherRevisions = unique(references.map(reference => reference.revisionUid).filter(revisionUid => revisionUid !== owner.revisionUid));
            if (otherRevisions.length) {
                // Validate Item ownership using fresh properties, including explicit read-access checks.
                // eslint-disable-next-line no-await-in-loop
                await load([owner.revisionUid], ['items_tag']);
                const owningItemProperty = cdm.getObject(owner.revisionUid)?.props?.items_tag;
                if (!owningItemProperty || owningItemProperty.hasReadAccess === false || !Array.isArray(owningItemProperty.dbValues) || owningItemProperty.dbValues.length !== 1 || !validUid(owningItemProperty.dbValues[0])) {
                    throw new Error('Cannot verify the owning Item of target revision ' + owner.revisionUid + '.');
                }
                const itemUid = owningItemProperty.dbValues[0];
                // A direct reference from the same Item is also scoped by its exact Item UID.
                const revisionsToRead = otherRevisions.filter(revisionUid => revisionUid !== itemUid);
                // eslint-disable-next-line no-await-in-loop
                await load(revisionsToRead, ['items_tag']);
                for (const revisionUid of revisionsToRead) {
                    const property = cdm.getObject(revisionUid)?.props?.items_tag;
                    if (!property || property.hasReadAccess === false || !Array.isArray(property.dbValues) || property.dbValues.length !== 1 || property.dbValues[0] !== itemUid) {
                        throw new Error('Target Form ' + uid + ' is referenced by another Item or an inaccessible owner (' + revisionUid + '). Import stopped.');
                    }
                }
                console.info('[Costing import] Shared same-Item Form verified: ' + uid + '; related owner count: ' + references.length);
            }
        }
        if (seen.size !== batch.length) { throw new Error('Could not verify every target Form attachment.'); }
    }
}
export async function readConfiguredBom(commandContext, importBook) {
    let phaseStart = Date.now();
    const importTiming = phase => { if (importBook) { const now = Date.now(); console.info('[Costing import] ' + phase + ': ' + (now - phaseStart) + ' ms'); phaseStart = now; } };
    const ctx = occurrenceContext(commandContext), selection = primarySelection(commandContext);
    if (!ctx || !ctx.topElement || !selection || selection.source !== 'primary' || !selection.selected ||
        selection.selected.length !== 1 || selection.selected[0].uid !== ctx.topElement.uid) {
        throw new Error('Select only the top BOM row.');
    }
    const rootUid = ctx.topElement.uid, initialState = snapshot(ctx);
    const pciUid = ctx.productContextInfo && ctx.productContextInfo.uid || ctx.currentState.pci_uid;
    // Validate the actual history-table service before the full structure/XML export.
    await load([rootUid], ['awb0UnderlyingObject']);
    const rootRevisionUid = val(cdm.getObject(rootUid), 'awb0UnderlyingObject');
    if (!validUid(rootRevisionUid)) { throw new Error('The root Item Revision is not accessible.'); }
    if (importBook && rootRevisionUid !== importBook.metadata.get('RootRevisionUID')) { throw new Error('Workbook belongs to a different root revision.'); }
    if (!importBook) { await preflightNativeAudit(rootRevisionUid); }
    const completeStructure = await fetchStructure(ctx);
    let ordered = completeStructure;
    let wanted;
    if (importBook) {
        wanted = new Set(importBook.rows.map(row => row[HEADERS.indexOf('_RevisionUID')]));
        if ([...wanted].some(uid => !validUid(uid))) { throw new Error('An edited row has no valid exported revision identity.'); }
        await load(completeStructure.map(node => node.uid), ['awb0UnderlyingObject']);
        const found = new Set();
        ordered = completeStructure.filter(node => {
            const revisionUid = val(cdm.getObject(node.uid), 'awb0UnderlyingObject');
            if (!validUid(revisionUid)) { throw new Error('Cannot verify current BOM membership.'); }
            const keep = wanted.has(revisionUid) && !found.has(revisionUid);
            if (wanted.has(revisionUid)) { found.add(revisionUid); }
            return node.uid === rootUid || keep;
        });
        if (found.size !== wanted.size) { throw new Error('An edited Item Revision is no longer in the configured BOM. Re-export.'); }
    }
    importTiming('BOM membership scan');
    const records = await fetchRecords(ordered);
    const root = records.get(rootUid);
    if (importBook && (root.id !== importBook.metadata.get('RootItemID') || root.revision !== importBook.metadata.get('RootRevision'))) { throw new Error('Workbook root identity changed.'); }
    const targetNodes = importBook ? ordered.filter(node => wanted.has(records.get(node.uid).revisionUid)) : ordered;
    const baseRows = buildRows(targetNodes, records, rootUid);
    importTiming('Root and edited revision properties');
    let revisionRuleUid = ctx.configContext && ctx.configContext.r_uid;
    if (!revisionRuleUid) { await load([pciUid], ['awb0CurrentRevRule']); revisionRuleUid = val(cdm.getObject(pciUid), 'awb0CurrentRevRule'); }
    const costingRecords = importBook ? new Map([...records].filter(([, record]) => wanted.has(record.revisionUid))) : records;
    const costing = await exportCosting(costingRecords, revisionRuleUid);
    const importAttachments = new Map();
    if (importBook) {
        // Check incoming ownership only for the relation selected for each edited row.
        // The other attached Form is not an import target.
        for (const row of baseRows) {
            const revisionUid = row[14], relation = row[18];
            if (relation) { importAttachments.set(revisionUid, new Map([[relation, costing.get(revisionUid)?.get(relation) || []]])); }
        }
        await validateImportAttachments(importAttachments);
    }
    importTiming('Target-only PLMXML and attachment ownership');
    const vehicleProjectId = root.projectIds[0] || '';
    const carriedRevisions = new Set(baseRows.filter(row => row[18] === 'P99_CP_Model1_CarryOverRel').map(row => row[14]));
    const historyCosting = new Map([...costing].filter(([revisionUid]) => carriedRevisions.has(revisionUid)));
    const history = await readCarryoverHistory(historyCosting, vehicleProjectId);
    importTiming('Target-only Carryover history');
    const state = {ctx, rootUid, initialState, pciUid, root, ordered, records, costing, historyCosting, history,
        rows: applyCarryoverHistory(enrichCostingRows(baseRows, costing), history, vehicleProjectId)};
    if (importBook) { state.validateAttachments = () => validateImportAttachments(importAttachments); }
    const form = Array.from(costing.values()).flatMap(relations => Array.from(relations.values()).flat())[0];
    state.lovs = form ? await readCostingLovs(form, importBook ? importBook.lovProperties : undefined) : {};
    importTiming('Changed-field LOVs');
    state.projectIds = state.lovs.p99_ModelAssign || [];
    state.rows = state.rows.map(source => {
        const row = [...source], relation = row[HEADERS.indexOf('_RelationInternalName')];
        const record = records.get(row[HEADERS.indexOf('_OccurrenceUID')]);
        const settings = relation ? (relation === 'P99_CP_Model1_CarryOverRel' ? root.projectValues : record.projectValues) : PROJECT_FIELDS.map(() => '');
        row.splice(6, PROJECT_FIELDS.length, ...settings);
        // Display context only: retain raw Form/Audit baselines for stale-value checks.
        row[INPUT_START + MODEL_INDEX] = vehicleProjectId;
        return row;
    });
    assertContextUnchanged(commandContext, state);
    return state;
}
export function uniqueCostingRows(rows) {
    const ignored = new Set(['_RowId', '_Depth', '_OccurrenceUID', '_StableOccurrenceId', '_ParentOccurrenceUID', '_ParentRevisionUID', '_RowRole']);
    const columns = HEADERS.map((name, index) => ({name, index})).filter(column => !ignored.has(column.name));
    const revisionIndex = HEADERS.indexOf('_RevisionUID'), validationIndex = HEADERS.indexOf('_Validation');
    const unique = new Map();
    for (const row of rows) {
        const uid = row[revisionIndex];
        if (!uid || !row[0] || !row[2]) { throw new Error('Cannot export a unique costing row without Item ID and revision identity.'); }
        const prior = unique.get(uid);
        if (prior && columns.some(({name, index}) => {
            if (name === '_Validation' && !String(prior[validationIndex]).startsWith('REVIEW_') && !String(row[validationIndex]).startsWith('REVIEW_')) { return false; }
            return prior[index] !== row[index];
        })) { throw new Error('Repeated Item Revision has inconsistent costing or project data: ' + row[0] + '/' + row[2] + '. Export again.'); }
        if (!prior) { unique.set(uid, row); }
    }
    return [...unique.values()];
}
export function costingFilename(itemId, date = new Date()) {
    const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('');
    return Array.from('COST_' + itemId + '_' + day + '.xlsx',
        character => character.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(character) ? '_' : character).join('');
}
export async function exportBom(commandContext) {
    if (exporting) { messagingService.showInfo('BOM export is already running.'); return; }
    exporting = true;
    let lease;
    try {
        lease = beginOperation('Export');
        messagingService.showInfo('Preparing the complete configured BOM Excel export. Keep this BOM open until it completes.');
        const state = await readConfiguredBom(commandContext);
        const {ctx, rootUid, initialState, pciUid, root} = state;
        const rows = uniqueCostingRows(state.rows);
        const reviewCount = rows.filter(row => row[HEADERS.indexOf('_Validation')].startsWith('REVIEW_') || row[HEADERS.indexOf('_CostingValidation')] !== 'OK').length;
        const bytes = await createWorkbook(rows, {
            SchemaVersion: SCHEMA_VERSION, HistorySource: 'Native Teamcenter Audit (Fnd0GeneralAudit)', ExportedAtUTC: new Date().toISOString(), RootItemID: root.id, RootRevision: root.revision,
            RootRevisionUID: root.revisionUid, RootOccurrenceUID: rootUid, ProductContextUID: pciUid,
            ConfigurationSnapshot: initialState, RootProjectID: root.projectIds[0], RootProjectUID: root.projectUids[0],
            RowCount: String(rows.length), ReviewRowCount: String(reviewCount),
            Scope: 'One costing row per unique Item Revision in the configured BOM; repeated BOM occurrences are merged. Access and configuration rules apply.',
            Classification: 'Compare revision owning_project tags with the vehicle root owning_project. Missing assignment is Owning project missing and cannot be imported.',
            TransferMode: 'P99_TM_BOM_Costing_Export', CostingSource: 'Exclusive values use PLMXML. Carryover values page through native General Audit for the vehicle project, match the exact source form UID, and select the newest logged timestamp; no match exports blank costs.',
            RelationMeaning: 'Type follows the root-project rule. Both costing forms are attached; the classified relation selects the exported and importable form.',
            ProjectSource: 'Revision owning_project only; no fallback to Projects assignments.',
            ImportStatus: 'Import accepts retained rows, matching Item ID and exported revision against the current configured BOM and form baselines. Only the costing block selected by the rechecked Type can be updated.',
            EditableNow: 'Only applicable costing inputs are editable. Project settings are read-only. Model Assigned is read-only for every row and is populated from the level-0 vehicle owning project. Missing-project rows cannot be imported. Grey reference fields are validated during import.'
        }, state.lovs);
        assertContextUnchanged(commandContext, state);
        const filename = costingFilename(root.id);
        const url = URL.createObjectURL(new Blob([bytes], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
        const anchor = document.createElement('a');
        anchor.href = url; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        messagingService.showInfo('Exported ' + rows.length + ' unique Item Revision costing rows from ' + state.rows.length + ' BOM occurrences.' + (reviewCount ? ' ' + reviewCount + ' row(s) require review; unhide _Validation to inspect them.' : ''));
    } catch (error) { messagingService.showError('BOM export failed: ' + (error.message || String(error))); }
    finally { exporting = false; endOperation(lease); }
}
export default {exportBom, readConfiguredBom, assertContextUnchanged, beginOperation, endOperation};
