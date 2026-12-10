/**
 * @module js/bmx0AuditCostCellRenderer
 */
/** Read-only presentation of nullable native Audit costs. */
import dm from 'soa/dataManagementService';
import cdm from 'soa/kernel/clientDataModel';
import adapterSvc from 'js/adapterService';
const FIELDS = ["p99_ModelAssign", "p99_Cost_Sum_up", "p99_Supply_Condition", "p99_Cost_Change_Factor", "p99_ECN_ID", "p99_Comments", "p99_Cost_Stage", "p99_CP_Vendor", "p99_Currency", "p99_TV_With_Tooling_Cost", "p99_TV_With_Tool_Cost_RM", "p99_TV_Variable_Cost", "p99_TV_Variable_Cost_RM", "p99_TV_Tooling_Cost", "p99_TV_Tool_Cost_RM", "p99_TV_Total_Tooling_Cost", "p99_TV_Total_Tool_Cost_RM", "p99_LVI_With_Tooling_Cost", "p99_LVI_With_Tool_Cost_RM", "p99_LVI_Variable_Cost", "p99_LVI_Variable_Cost_RM", "p99_LVI_Tooling_Cost", "p99_LVI_Tool_Cost_RM", "p99_LVI_Total_Tooling_Cost", "p99_LVI_Total_Tool_Cost_RM", "p99_LVV_With_Tooling_Cost", "p99_LVV_With_Tool_Cost_RM", "p99_LVV_Variable_Cost", "p99_LVV_Variable_Cost_RM", "p99_LVV_Tooling_Cost", "p99_LVV_Tool_Cost_RM", "p99_LVV_Total_Tooling_Cost", "p99_LVV_Total_Tool_Cost_RM"];
const MASK = 'p99_CostNullState';
const pending = new Map();
const queued = new Map();
const paintTokens = new WeakMap();
let scheduled = false;
function scalar(object, name) {
    const prop = object && object.props && object.props[name];
    if (!prop || !Array.isArray(prop.dbValues) || prop.dbValues.length > 1) { throw new Error('Audit absence state unavailable'); }
    return prop.dbValues.length && prop.dbValues[0] != null ? String(prop.dbValues[0]) : '';
}
export function formatAuditNumericCell(name, mask, original) {
    const index = FIELDS.indexOf(name);
    if (index < 9) { throw new Error('Unexpected Audit numeric column'); }
    if (mask === '') { return original; } // Legacy records: never guess from zero.
    if (!/^P99C1:[01]{33}$/.test(mask)) { throw new Error('Invalid Audit absence state'); }
    return mask[index + 6] === '1' ? '' : original;
}
async function flush() {
    scheduled = false;
    const work = [...queued.values()]; queued.clear();
    for (let offset = 0; offset < work.length; offset += 100) {
        const batch = work.slice(offset, offset + 100);
        try {
            // Keep batch requests sequential to bound server load while rendering Audit rows.
            // eslint-disable-next-line no-await-in-loop
            const response = await dm.getPropertiesUnchecked(batch.map(entry => cdm.getObject(entry.uid) || {uid: entry.uid, type: 'Fnd0GeneralAudit'}), [MASK]);
            const data = response && (response.ServiceData || response.serviceData || response);
            if (data && data.partialErrors && data.partialErrors.length) { throw new Error('Incomplete Audit property response'); }
            for (const entry of batch) {
                try { entry.resolve(scalar(cdm.getObject(entry.uid), MASK)); }
                catch (error) { pending.delete(entry.uid); entry.reject(error); }
            }
        } catch (error) {
            for (const entry of batch) { pending.delete(entry.uid); entry.reject(error); }
        }
    }
}
function maskFor(uid) {
    const object = cdm.getObject(uid);
    if (object && object.props && object.props[MASK] && Array.isArray(object.props[MASK].dbValues)) {
        return Promise.resolve(scalar(object, MASK));
    }
    if (!pending.has(uid)) {
        pending.set(uid, new Promise((resolve, reject) => queued.set(uid, {uid, resolve, reject})));
        if (!scheduled) { scheduled = true; Promise.resolve().then(flush); }
    }
    return pending.get(uid);
}
function displayText(vmo, name) {
    const prop = vmo && vmo.props && vmo.props[name];
    if (!prop) { return ''; }
    if (prop.uiValue != null) { return String(prop.uiValue); }
    if (Array.isArray(prop.displayValues)) { return prop.displayValues.join(', '); }
    if (Array.isArray(prop.uiValues)) { return prop.uiValues.join(', '); }
    if (prop.dbValue != null) { return String(prop.dbValue); }
    return Array.isArray(prop.dbValues) ? prop.dbValues.join(', ') : '';
}
function render(vmo, container, name) {
    if (!container) { return container; }
    const span = document.createElement('span');
    const original = displayText(vmo, name);
    const token = {}; paintTokens.set(container, token);
    container.replaceChildren(span);
    const row = vmo && (cdm.getObject(vmo.uid) || vmo);
    const adapted = row && adapterSvc.getAdaptedObjectsSync([row]);
    const object = adapted && adapted[0] || row;
    if (!object || object.type !== 'Fnd0GeneralAudit') { span.textContent = original; return container; }
    span.textContent = '\u2026'; span.title = 'Loading history';
    maskFor(object.uid).then(mask => {
        if (paintTokens.get(container) !== token) { return; }
        span.textContent = formatAuditNumericCell(name, mask, original); span.title = '';
    }).catch(() => {
        if (paintTokens.get(container) !== token) { return; }
        span.textContent = 'History unavailable'; span.title = 'Refresh to retry loading this history value.';
    });
    return container;
}
export const renderCost24 = (vmo, container) => render(vmo, container, "p99_TV_With_Tooling_Cost");
export const renderCost25 = (vmo, container) => render(vmo, container, "p99_TV_With_Tool_Cost_RM");
export const renderCost26 = (vmo, container) => render(vmo, container, "p99_TV_Variable_Cost");
export const renderCost27 = (vmo, container) => render(vmo, container, "p99_TV_Variable_Cost_RM");
export const renderCost28 = (vmo, container) => render(vmo, container, "p99_TV_Tooling_Cost");
export const renderCost29 = (vmo, container) => render(vmo, container, "p99_TV_Tool_Cost_RM");
export const renderCost30 = (vmo, container) => render(vmo, container, "p99_TV_Total_Tooling_Cost");
export const renderCost31 = (vmo, container) => render(vmo, container, "p99_TV_Total_Tool_Cost_RM");
export const renderCost32 = (vmo, container) => render(vmo, container, "p99_LVI_With_Tooling_Cost");
export const renderCost33 = (vmo, container) => render(vmo, container, "p99_LVI_With_Tool_Cost_RM");
export const renderCost34 = (vmo, container) => render(vmo, container, "p99_LVI_Variable_Cost");
export const renderCost35 = (vmo, container) => render(vmo, container, "p99_LVI_Variable_Cost_RM");
export const renderCost36 = (vmo, container) => render(vmo, container, "p99_LVI_Tooling_Cost");
export const renderCost37 = (vmo, container) => render(vmo, container, "p99_LVI_Tool_Cost_RM");
export const renderCost38 = (vmo, container) => render(vmo, container, "p99_LVI_Total_Tooling_Cost");
export const renderCost39 = (vmo, container) => render(vmo, container, "p99_LVI_Total_Tool_Cost_RM");
export const renderCost40 = (vmo, container) => render(vmo, container, "p99_LVV_With_Tooling_Cost");
export const renderCost41 = (vmo, container) => render(vmo, container, "p99_LVV_With_Tool_Cost_RM");
export const renderCost42 = (vmo, container) => render(vmo, container, "p99_LVV_Variable_Cost");
export const renderCost43 = (vmo, container) => render(vmo, container, "p99_LVV_Variable_Cost_RM");
export const renderCost44 = (vmo, container) => render(vmo, container, "p99_LVV_Tooling_Cost");
export const renderCost45 = (vmo, container) => render(vmo, container, "p99_LVV_Tool_Cost_RM");
export const renderCost46 = (vmo, container) => render(vmo, container, "p99_LVV_Total_Tooling_Cost");
export const renderCost47 = (vmo, container) => render(vmo, container, "p99_LVV_Total_Tool_Cost_RM");
export default {renderCost24, renderCost25, renderCost26, renderCost27, renderCost28, renderCost29, renderCost30, renderCost31, renderCost32, renderCost33, renderCost34, renderCost35, renderCost36, renderCost37, renderCost38, renderCost39, renderCost40, renderCost41, renderCost42, renderCost43, renderCost44, renderCost45, renderCost46, renderCost47};
