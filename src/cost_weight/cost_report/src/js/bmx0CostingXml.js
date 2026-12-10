/**
 * @module js/bmx0CostingXml
 */
const NS = 'http://www.plmxml.org/Schemas/PLMXMLSchema';
const RELATIONS = ['P99_CP_ExclusivePartRel', 'P99_CP_Model1_CarryOverRel'];
import {FIELDS, PROJECT_FIELDS, FORM_TYPES} from 'js/bmx0CostingFields';
const elements = (node, name) => Array.from(node.getElementsByTagNameNS(NS, name));
const direct = (node, name) => Array.from(node.children || []).filter(e => e.namespaceURI === NS && e.localName === name);
const ref = value => (value || '').replace(/^#/, '');
export function parseCostingXml(text) {
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) { throw new Error('PLMXML must not contain a DTD or entity declaration.'); }
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length || !doc.documentElement || doc.documentElement.localName !== 'PLMXML' || doc.documentElement.namespaceURI !== NS) {
        throw new Error('Server export did not return valid PLMXML.');
    }
    const header = elements(doc, 'Header')[0];
    if (!header || header.getAttribute('transferContext') !== 'P99_TM_BOM_Costing_Export') { throw new Error('PLMXML transfer mode does not match P99_TM_BOM_Costing_Export.'); }
    const forms = new Map();
    for (const form of elements(doc, 'Form')) {
        const apps = direct(form, 'ApplicationRef').filter(a => a.getAttribute('application') === 'Teamcenter');
        const uid = apps[0] && apps[0].getAttribute('label');
        if (!uid) { throw new Error('Costing Form has no Teamcenter UID.'); }
        const attrs = direct(form, 'UserData').filter(d => d.getAttribute('type') === 'FormAttributes');
        const properties = new Map();
        for (const group of attrs) { for (const value of direct(group, 'UserValue')) {
            const key = value.getAttribute('title');
            if (properties.has(key)) { throw new Error('Duplicate form property in PLMXML: ' + key); }
            properties.set(key, value.getAttribute('value'));
        } }
        const id = form.getAttribute('id');
        if (forms.has(id)) { throw new Error('Duplicate Form XML identity.'); }
        forms.set(id, {uid, projectValues: PROJECT_FIELDS.map(name => properties.get(name) || ''), values: FIELDS.map(name => properties.has(name) ? properties.get(name) : ''),
            missing: FIELDS.filter(name => !properties.has(name)), type: form.getAttribute('subType')});
    }
    const revisions = new Map();
    for (const revision of elements(doc, 'ProductRevision')) {
        const app = direct(revision, 'ApplicationRef').find(a => a.getAttribute('application') === 'Teamcenter');
        // In the verified XML label is the Item UID; version is the Item Revision UID.
        const uid = app && app.getAttribute('version');
        if (!uid) { throw new Error('ProductRevision has no Teamcenter revision UID in ApplicationRef.version.'); }
        if (revisions.has(uid)) { throw new Error('Duplicate revision UID in PLMXML.'); }
        const attached = new Map(RELATIONS.map(name => [name, []]));
        for (const association of direct(revision, 'AssociatedForm')) {
            const relation = association.getAttribute('role');
            if (!attached.has(relation)) { continue; }
            const form = forms.get(ref(association.getAttribute('formRef')));
            if (!form) { throw new Error('Associated costing Form reference is missing from PLMXML.'); }
            if (!FORM_TYPES.includes(form.type)) { throw new Error('Unsupported costing form type. Expected the configured costing Form.'); }
            attached.get(relation).push(form);
        }
        revisions.set(uid, attached);
    }
    return revisions;
}
export function enrichCostingRows(rows, revisions) {
    const owners = new Map();
    for (const [revisionUid, attached] of revisions) {
        for (const [relation, forms] of attached) { for (const form of forms) {
            if (!owners.has(form.uid)) { owners.set(form.uid, new Set()); }
            owners.get(form.uid).add(revisionUid+'|'+relation);
        } }
    }
    return rows.map(row => {
        const revisionUid = row[14], expected = row[18], isRoot = row[22] === 'ROOT';
        const attached = revisions.get(revisionUid);
        if (!attached) { throw new Error('PLMXML omitted configured Item Revision ' + revisionUid + '. No partial workbook was downloaded.'); }
        const validation = [];
        const forms = RELATIONS.map(name => {
            const found = attached.get(name) || [];
            if (found.length > 1) { validation.push('MULTIPLE_FORMS:' + name); return null; }
            if (name !== RELATIONS[1] && found.length === 1 && found[0].missing.length) { validation.push('MISSING_FIELDS:' + name + ':' + found[0].missing.join(',')); }
            return found[0] || null;
        });
        const actual = RELATIONS.filter((name, i) => (attached.get(name) || []).length);
        if (forms.some(form => form && owners.get(form.uid).size > 1)) { validation.push('SHARED_FORM_ACROSS_COSTING_ATTACHMENTS'); }
        if (!actual.length) { validation.push('NO_COSTING_FORM'); }
        if (expected && !actual.includes(expected)) { validation.push('PROJECT_RELATION_MISMATCH'); }
        if (expected && actual.some(name => name !== expected)) { validation.push('ADDITIONAL_NONMATCHING_RELATION'); }
        const selectedIndex = RELATIONS.indexOf(expected), selected = forms[selectedIndex];
        // Both relations are deliberately present on every new item. Only the classified one supplies values.
        const cleanValidation = validation.filter(v => v !== 'ADDITIONAL_NONMATCHING_RELATION');
        const values = selected ? selected.values : FIELDS.map(() => '');
        const projectValues = selected ? selected.projectValues : PROJECT_FIELDS.map(() => '');
        return [...row.slice(0, 6), ...projectValues, ...values, ...row.slice(6), forms[0] ? forms[0].uid : '',
            forms[1] ? forms[1].uid : '', actual.join(';'), cleanValidation.join(';') || 'OK', revisionUid,
            selectedIndex === 0 && selected ? JSON.stringify(values) : '', selectedIndex === 1 && selected ? JSON.stringify(values) : ''];
    });
}
export default {parseCostingXml, enrichCostingRows};
