
// Copyright (c) 2025 HSS
/**
 * @module js/cloneUtils
 *
 * Exports:
 *  - copyCompToCln(input)
 *  - updateWeightFromTargetMass(input)
 *  - updateWeightFromDesignMass(input)
 *  - updateWeightFromActualMass(input)
 */

import { getBaseUrlPath } from 'app';
import _ from 'lodash';
import $ from 'jquery';
import cfgSvc from 'js/configurationService';
import appCtxSvc from 'js/appCtxService';
import uwPropertySvc from 'js/uwPropertyService';
import modelPropSvc from 'js/modelPropertyService';
import viewModelObjectService from 'js/viewModelObjectService';

var exports = {};

function getNumericFromProp(prop) {
    if (!prop) return NaN;
    const raw = (typeof prop.getValue === 'function') ? prop.getValue() : prop.value;
    const n = Number(raw);
    return isNaN(n) ? NaN : n;
}

export function copyCompToCln(input) {
    const vmo = input?.vmo ?? input;
    const props = vmo?.props;
    if (!props) {
        console.warn('copyCompToCln: no props found', input);
        return;
    }

    Object.keys(props).forEach(key => {
        if (!key.endsWith('Comp')) return;
        const compProp = props[key];
        const baseName = key.slice(0, -4); // remove "Comp"
        const clnKey = baseName + 'Cln';
        const clnProp = props[clnKey];

        if (!clnProp) return;

        const rawVal = compProp?.getValue ? compProp.getValue() : compProp?.value;
        const valStr = String(rawVal ?? '');

        clnProp.isEditable = true;
        clnProp.value = valStr;
        clnProp.dbValue = valStr;

        if (typeof clnProp.updateViewModelProperty === 'function') {
            try { clnProp.updateViewModelProperty(valStr); } catch (e) { /* ignore */ }
        }
        if (typeof clnProp.onChange === 'function') {
            try { clnProp.onChange({ target: { value: valStr } }); } catch (e) { /* ignore */ }
        }
        if (typeof clnProp.onBlur === 'function') {
            try { clnProp.onBlur(); } catch (e) { /* ignore */ }
        }

        console.log(`copyCompToCln: ${key} → ${clnKey} = ${valStr}`);
    });
}

/**
 * Helper to update G and KG objects for a specific mass prop key
 */
function doUpdateWeightForKey(input, massKey) {
    const vmo = input?.vmo ?? input;
    const props = vmo?.props;
    if (!props) {
        console.warn(`updateWeightFromMass(${massKey}): no props found`, input);
        return;
    }

    const massProp = props[massKey];
    if (!massProp) {
        console.warn(`updateWeightFromMass(${massKey}): prop not present`);
        return;
    }

    const numeric = getNumericFromProp(massProp);
    if (isNaN(numeric)) {
        // if not numeric, clear fields (optional) or do nothing; here we clear to be explicit
        const gObjC = props.p99_WeightGObj;
        const kgObjC = props.p99_WeightKGObj;
        const empty = '';
        if (gObjC) { gObjC.value = empty; gObjC.dbValue = empty; if (typeof gObjC.updateViewModelProperty === 'function') gObjC.updateViewModelProperty(empty); }
        if (kgObjC) { kgObjC.value = empty; kgObjC.dbValue = empty; if (typeof kgObjC.updateViewModelProperty === 'function') kgObjC.updateViewModelProperty(empty); }
        console.log(`updateWeightFromMass(${massKey}): non-numeric, cleared G/KG`);
        return;
    }

    const gVal = numeric;
    const kgVal = numeric / 1000;

    const gObj = props.p99_WeightGObj;
    const kgObj = props.p99_WeightKGObj;

    if (gObj) {
        const gStr = String(gVal);
        gObj.isEditable = true;
        gObj.value = gStr;
        gObj.dbValue = gStr;
        if (typeof gObj.updateViewModelProperty === 'function') {
            try { gObj.updateViewModelProperty(gStr); } catch (e) { /* ignore */ }
        }
        if (typeof gObj.onChange === 'function') {
            try { gObj.onChange({ target: { value: gStr } }); } catch (e) { /* ignore */ }
        }
        if (typeof gObj.onBlur === 'function') {
            try { gObj.onBlur(); } catch (e) { /* ignore */ }
        }
    }

    if (kgObj) {
        const kgStr = String(kgVal);
        kgObj.isEditable = true;
        kgObj.value = kgStr;
        kgObj.dbValue = kgStr;
        if (typeof kgObj.updateViewModelProperty === 'function') {
            try { kgObj.updateViewModelProperty(kgStr); } catch (e) { /* ignore */ }
        }
        if (typeof kgObj.onChange === 'function') {
            try { kgObj.onChange({ target: { value: kgStr } }); } catch (e) { /* ignore */ }
        }
        if (typeof kgObj.onBlur === 'function') {
            try { kgObj.onBlur(); } catch (e) { /* ignore */ }
        }
    }

    console.log(`doUpdateWeightForKey(${massKey}): mass=${numeric} → G=${gVal}, KG=${kgVal}`);
}

// Separate action entry points
export function updateWeightFromTargetMass(input) {
    return doUpdateWeightForKey(input, 'p99_TargetMass');
}
export function updateWeightFromDesignMass(input) {
    return doUpdateWeightForKey(input, 'p99_DesignMass');
}
export function updateWeightFromActualMass(input) {
    return doUpdateWeightForKey(input, 'p99_ActualMass');
}

// default export (for AW deps)
export default {
    copyCompToCln,
    updateWeightFromTargetMass,
    updateWeightFromDesignMass,
    updateWeightFromActualMass
};

