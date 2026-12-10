/**
 * @module js/bmx0ProjectSource
 */
/** Explicit owning-project policy. Empty owning_project never falls back to Projects. */
const NULL_UID = 'AAAAAAAAAAAAAA';
function refs(object, property, required) {
    const prop = object && object.props && object.props[property];
    const identity = object && object.uid ? ' on revision ' + object.uid : '';
    if (prop && prop.hasReadAccess === false) {
        throw new Error('Cannot read ' + property + identity + '; property access was denied.');
    }
    const raw = prop && prop.dbValues;
    if (!Array.isArray(raw)) {
        if (required) { throw new Error('Cannot read ' + property + identity + '; check property access before exporting.'); }
        return [];
    }
    // The AWC client data model converts SOA isNulls=true entries to null.
    // This is a readable but unassigned reference, not a malformed project UID.
    const invalid = raw.findIndex(value => value !== null && typeof value !== 'string');
    if (invalid !== -1) {
        throw new Error('Invalid ' + property + ' reference' + identity + ': expected a UID string or null, received ' + typeof raw[invalid] + '.');
    }
    return [...new Set(raw.filter(value => value !== null && value && value !== NULL_UID))];
}
export const PROJECT_POLICY = 'owning_project';
export function resolveProjectSource(revision) {
    const ids = refs(revision, 'owning_project', true);
    if (ids.length > 1) { throw new Error('owning_project must be a scalar project reference.'); }
    return {projects: ids, conflict: false, source: ids.length ? 'REVISION_OWNING_PROJECT' : 'NONE'};
}
export default {resolveProjectSource, PROJECT_POLICY};
