/**
 * @module js/bmx0ExportCore
 */
import {FIELD_DEFINITIONS} from 'js/bmx0CostingFields';

export const EXCLUSIVE = 'P99_CP_ExclusivePartRel';
export const CARRIED = 'P99_CP_Model1_CarryOverRel';
export const HEADERS = ['ID', 'Name', 'Revision', 'Revision Name', 'Owning Project', 'Type', ...FIELD_DEFINITIONS.map(f => f.label),
    '_RowId', '_Depth', '_OccurrenceUID', '_StableOccurrenceId', '_ParentOccurrenceUID',
    '_RootOccurrenceUID', '_RootRevisionUID', '_ItemUID', '_RevisionUID', '_ParentRevisionUID',
    '_ProjectUID', '_RootProjectUID', '_RelationInternalName', '_Validation', '_ProjectSource',
    '_RootProjectID', '_RowRole', '_ExclusiveFormUID', '_CarriedOverFormUID', '_ActualCostingRelations', '_CostingValidation', '_PLMXMLRevisionUID', '_ExclusiveBaseline', '_CarriedOverBaseline', '_CarryoverHistoryUID', '_CarryoverHistorySequence', '_VehicleProjectID'];
export function classify(rootProjectUid, projectUids, isRoot) {
    if (!projectUids.length) { return {type: 'Owning project missing', relation: '', status: 'REVIEW_MISSING_PROJECT'}; }
    if (isRoot) { return {type: EXCLUSIVE + ' [Exclusive part]', relation: EXCLUSIVE, status: 'ROOT'}; }
    if (projectUids.length !== 1) {
        return {type: '-', relation: '', status: 'REVIEW_MULTIPLE_PROJECTS'};
    }
    if (!rootProjectUid) { return {type: '-', relation: '', status: 'REVIEW_ROOT_PROJECT_MISSING'}; }
    const exclusive = projectUids[0] === rootProjectUid;
    return {type: exclusive ? EXCLUSIVE + ' [Exclusive part]' : CARRIED + ' [Carried Over]',
        relation: exclusive ? EXCLUSIVE : CARRIED, status: 'OK'};
}
export function orderOccurrences(rootUid, nodes) {
    const byParent = new Map();
    for (const node of nodes.values()) {
        if (node.uid === rootUid) { continue; }
        if (!node.parentUid || !nodes.has(node.parentUid)) { throw new Error('Incomplete BOM parent chain: ' + node.uid); }
        if (!byParent.has(node.parentUid)) { byParent.set(node.parentUid, []); }
        byParent.get(node.parentUid).push(node);
    }
    for (const children of byParent.values()) { children.sort((a, b) => a.position - b.position || a.uid.localeCompare(b.uid)); }
    const result = [], visited = new Set(), stack = [{uid: rootUid, depth: 0, path: '1'}];
    while (stack.length) {
        const entry = stack.pop();
        if (visited.has(entry.uid)) { throw new Error('Repeated or cyclic occurrence identity: ' + entry.uid); }
        const node = nodes.get(entry.uid);
        if (!node) { throw new Error('Missing occurrence: ' + entry.uid); }
        visited.add(entry.uid); result.push({...node, depth: entry.depth, path: entry.path});
        const children = byParent.get(entry.uid) || [];
        if (Number.isFinite(node.childCount) && children.length !== node.childCount) {
            throw new Error('BOM retrieval incomplete at ' + entry.uid + ': expected ' + node.childCount + ' children, received ' + children.length);
        }
        for (let i = children.length - 1; i >= 0; --i) { stack.push({uid: children[i].uid, depth: entry.depth + 1, path: entry.path + '.' + (i + 1)}); }
    }
    if (visited.size !== nodes.size) { throw new Error('BOM contains unreachable occurrences.'); }
    return result;
}
export function mergePage(nodes, response) {
    if (!Array.isArray(response.parentChildrenInfos)) { throw new Error('Unexpected getOccurrences4 response: parentChildrenInfos is missing.'); }
    const nextPosition = new Map();
    for (const node of nodes.values()) {
        if (node.parentUid) { nextPosition.set(node.parentUid, Math.max(nextPosition.get(node.parentUid) || 0, node.position + 1)); }
    }
    const apply = (info, parentUid, expanded) => {
        if (!info || !info.occurrenceId) { throw new Error('Server returned an occurrence without an ID.'); }
        const old = nodes.get(info.occurrenceId);
        if (old && parentUid && old.parentUid && old.parentUid !== parentUid) { throw new Error('Occurrence belongs to conflicting parents.'); }
        const count = info.numberOfChildren;
        if (!Number.isInteger(count) || count < 0) { throw new Error('Server returned an invalid BOM child count.'); }
        // A child preview only hints that a branch needs expansion. TC2406 can
        // report 64 here while the expanded parent and native workbook have nine rows.
        // Compare expanded-parent counts with each other, never with preview counts.
        if (expanded && old && old.countSource === 'expanded' && old.childCount !== count) {
            throw new Error('BOM child count changed for ' + info.occurrenceId + ': ' + old.childCount + ' -> ' + count + '. Please export again.');
        }
        const authoritative = expanded || old && old.countSource === 'expanded';
        const childCount = expanded ? count : authoritative ? old.childCount : Math.max(old && old.childCount || 0, count);
        // Parent-info position is not a sibling position. Preserve the child-list
        // order across pages; the captured TC2406 response has equal/invalid positions.
        let position = old && old.position;
        if (parentUid && (!old || !old.parentUid)) {
            position = nextPosition.get(parentUid) || 0;
            nextPosition.set(parentUid, position + 1);
        }
        nodes.set(info.occurrenceId, {...old, uid: info.occurrenceId, parentUid: parentUid || old && old.parentUid || '',
            stableId: info.stableId || old && old.stableId || '', position: Number.isFinite(position) ? position : 0, childCount, countSource: authoritative ? 'expanded' : 'preview'});
    };
    for (const group of response.parentChildrenInfos) {
        apply(group.parentInfo, '', true);
        if (!Array.isArray(group.childrenInfo)) { throw new Error('Server returned incomplete child information.'); }
        for (const child of group.childrenInfo) { apply(child, group.parentInfo.occurrenceId, false); }
    }
}

function childCounts(nodes) {
    const counts = new Map();
    for (const node of nodes.values()) {
        if (node.parentUid) { counts.set(node.parentUid, (counts.get(node.parentUid) || 0) + 1); }
    }
    return counts;
}

// An Expand Below hierarchy threshold can leave unexpanded branches even when
// the outer cursor and all returned parent cursors say endReached=true.
// Fetch those branches explicitly within the same configured product context.
export async function retrieveCompleteBom(rootNode, initialInput, request) {
    const nodes = new Map([[rootNode.uid, {uid: rootNode.uid, parentUid: '', position: 0, stableId: rootNode.stableId || ''}]]);
    const limit = 1000;
    let calls = 0;
    // Match SOA model-object serialization and avoid copying cached VMO graphs.
    const clone = value => JSON.parse(JSON.stringify(value, (key, item) =>
        item && typeof item.uid === 'string' && typeof item.type === 'string' ? {uid: item.uid, type: item.type} : item));
    async function readBranch(parentUid) {
        let cursor;
        let finished = false;
        const seen = new Set();
        for (let page = 0; page < limit; page++) {
            if (++calls > limit) { throw new Error('BOM export exceeded the request limit. No partial workbook was downloaded.'); }
            const input = clone(initialInput), data = input.inputData;
            data.parentElement = parentUid;
            data.expansionCriteria = {...data.expansionCriteria, expandBelow: true, levelNExpand: -1,
                loadTreeHierarchyThreshold: 500, scopeForExpandBelow: parentUid};
            data.requestPref = {...data.requestPref, useCursor: ['true'], resetCursor: [page === 0 ? 'true' : 'false'],
                reuseCursor: [page === 0 ? 'false' : 'true']};
            if (cursor) { data.cursor = clone(cursor); }
            // Continue the hierarchy stream or the parent-local page as appropriate.
            // eslint-disable-next-line no-await-in-loop
            const response = await request(input);
            mergePage(nodes, response);
            const group = response.parentChildrenInfos.find(entry => entry.parentInfo.occurrenceId === parentUid);
            if (page === 0 && !group) { throw new Error('BOM response did not identify the requested parent.'); }
            const overall = response.cursor, local = group && group.cursor;
            const valid = value => value && typeof value.endReached === 'boolean';
            if (!valid(overall) && !valid(local)) { throw new Error('Server did not confirm the BOM paging state.'); }
            const next = valid(overall) && !overall.endReached ? overall : valid(local) && !local.endReached ? local : valid(overall) ? overall : local;
            if (next.endReached) { finished = true; break; }
            // TC2406 can advance its server-side hierarchy cursor while returning
            // identical cursor fields. Measure actual new occurrences/parent links too.
            const edgeCount = [...nodes.values()].filter(node => node.parentUid).length;
            const signature = JSON.stringify({cursor: next, occurrences: nodes.size, edges: edgeCount});
            if (seen.has(signature)) { throw new Error('BOM paging stopped making progress. No partial workbook was downloaded.'); }
            seen.add(signature);
            // Siemens ExpandBelowCallProvider advances hierarchy pages using
            // resetCursor/reuseCursor and leaves the original request cursor alone.
            // Only a parent-local continuation consumes its returned cursor.
            cursor = valid(overall) && !overall.endReached ? undefined : next;
        }
        if (!finished) { throw new Error('BOM export exceeded the paging limit. No partial workbook was downloaded.'); }
        const node = nodes.get(parentUid), count = childCounts(nodes).get(parentUid) || 0;
        if (!node || !Number.isFinite(node.childCount) || count !== node.childCount) {
            throw new Error('BOM branch is incomplete after paging: ' + parentUid + '. No partial workbook was downloaded.');
        }
    }
    await readBranch(rootNode.uid);
    for (let branch = 0; branch < limit; branch++) {
        const counts = childCounts(nodes);
        const pending = [...nodes.values()].find(node => node.childCount !== (counts.get(node.uid) || 0));
        if (!pending) {
            if (nodes.get(rootNode.uid).parentUid) { throw new Error('The BOM root was returned as a child.'); }
            return orderOccurrences(rootNode.uid, nodes);
        }
        if (!Number.isFinite(pending.childCount) || pending.childCount < (counts.get(pending.uid) || 0)) { throw new Error('Conflicting BOM child counts.'); }
        // Complete one bounded branch before selecting the next missing branch.
        // eslint-disable-next-line no-await-in-loop
        await readBranch(pending.uid);
    }
    throw new Error('BOM export exceeded the branch limit. No partial workbook was downloaded.');
}
export function buildRows(ordered, records, rootUid) {
    const root = records.get(rootUid);
    if (!root || root.projectUids.length > 1 || root.projectConflict) { throw new Error('The top BOM item has ambiguous project assignments.'); }
    return ordered.map(node => {
        const r = records.get(node.uid);
        if (!r || !r.itemUid || !r.revisionUid || !r.id || !r.revision) { throw new Error('Cannot identify the Item and Item Revision for occurrence ' + node.uid + '.'); }
        const parent = records.get(node.parentUid);
        let c = classify(root.projectUids[0], r.projectUids, node.uid === rootUid);
        if (r.projectConflict) { c = {type: '-', relation: '', status: 'REVIEW_ITEM_REVISION_PROJECT_CONFLICT'}; }
        return [r.id, r.name, r.revision, r.revisionName, r.projectIds.join('; '), c.type, node.path, String(node.depth),
            node.uid, node.stableId, node.parentUid, rootUid, root.revisionUid, r.itemUid, r.revisionUid,
            parent ? parent.revisionUid : '', r.projectUids.join(';'), root.projectUids[0] || '', c.relation, c.status,
            r.projectSource, root.projectIds[0] || '', node.uid === rootUid ? 'ROOT' : 'BOM_OCCURRENCE'];
    });
}
