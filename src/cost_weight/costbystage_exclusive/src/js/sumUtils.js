// Copyright (c) 2025 & 2026 HSS

/**
 * @module js/sumUtils
 */

import { getBaseUrlPath } from 'app';
import _ from 'lodash';
import $ from 'jquery';
import cfgSvc from 'js/configurationService';
import appCtxSvc from 'js/appCtxService';
import uwPropertySvc from 'js/uwPropertyService';
import modelPropSvc from 'js/modelPropertyService';
import viewModelObjectService from 'js/viewModelObjectService';
import cdm from 'soa/kernel/clientDataModel';
import editHandlerService from 'js/editHandlerService';

var exports = {};

function getNumeric(prop) {
    if (!prop) return 0;
    const raw = (typeof prop.getValue === "function") ? prop.getValue() : prop.value;
    const num = Number(raw);
    return isNaN(num) ? 0 : num;
}

const rmMappings = [
    // Reference Value
    { source: "p99_Total_Cost",              target: "p99_Total_Cost_RM"          },
    { source: "p99_Variable_Cost",           target: "p99_Variable_Cost_RM"       },
    { source: "p99_Tooling_Cost",            target: "p99_Tooling_Cost_RM"        },
    { source: "p99_Total_Tooling_Cost",      target: "p99_Total_Tooling_Cost_RM"  },
];

export function logCExchangeR( input ) {

    const vmo = input?.vmo ?? input;
    const props = vmo?.props;

/*  console.log("INPUT =", input);
    console.log("VMO =", input?.vmo ?? input);
    console.log("VMO only =", vmo);
    console.log("PROPS =", (input?.vmo ?? input)?.props);
    console.log("PROPS only =", props);
*/
    if( !props ) {
        console.warn( 'No props found', input );
        return {};
    }

/*  console.log("Property Keys:", Object.keys(props)); */

    const sel_currencyProp = props.p99_Currency;
    const ce_MYRProp = props.p99_cer_MYR;
    const ce_USDProp = props.p99_cer_USD;
    const ce_JPYProp = props.p99_cer_JPY;
    const ce_THBProp = props.p99_cer_THB;
    const ce_IDRProp = props.p99_cer_IDR;
    const ce_SGDProp = props.p99_cer_SGD;
    const ce_CNYProp = props.p99_cer_CNY;
    const ce_EURProp = props.p99_cer_EUR;
    const ce_KRWProp = props.p99_cer_KRW;
    const ce_PHPProp = props.p99_cer_PHP;
    const ce_INRProp = props.p99_cer_INR;
    const ce_VNDProp = props.p99_cer_VND;
    const ce_TWDProp = props.p99_cer_TWD;

/*  console.log( 'Selected Currency value:', sel_currencyProp?.value );
        console.log( 'Selected Currency dbvalue:', sel_currencyProp?.dbvalue );
    console.log( 'MYR ERate value:', ce_MYRProp?.value );
        console.log( 'MYR ERate dbvalue:', ce_MYRProp?.dbvalue );
    console.log( 'USD ERate value:', ce_USDProp?.value );
        console.log( 'USD ERate dbvalue:', ce_USDProp?.dbvalue );
    console.log( 'JPY ERate value:', ce_JPYProp?.value );
        console.log( 'JPY ERate dbvalue:', ce_JPYProp?.dbvalue );
    console.log( 'THB ERate value:', ce_THBProp?.value );
        console.log( 'THB ERate dbvalue:', ce_THBProp?.dbvalue );
    console.log( 'IDR ERate value:', ce_IDRProp?.value );
        console.log( 'IDR ERate dbvalue:', ce_IDRProp?.dbvalue );
    console.log( 'SGD ERate value:', ce_SGDProp?.value );
        console.log( 'SGD ERate dbvalue:', ce_SGDProp?.dbvalue );
    console.log( 'CNY ERate value:', ce_CNYProp?.value );
        console.log( 'CNY ERate dbvalue:', ce_CNYProp?.dbvalue );
    console.log( 'EUR ERate value:', ce_EURProp?.value );
        console.log( 'EUR ERate dbvalue:', ce_EURProp?.dbvalue );
    console.log( 'KRW ERate value:', ce_KRWProp?.value );
        console.log( 'KRW ERate dbvalue:', ce_KRWProp?.dbvalue );
    console.log( 'PHP ERate value:', ce_PHPProp?.value );
        console.log( 'PHP ERate dbvalue:', ce_PHPProp?.dbvalue );
    console.log( 'INR ERate value:', ce_INRProp?.value );
        console.log( 'INR ERate dbvalue:', ce_INRProp?.dbvalue );
    console.log( 'VND ERate value:', ce_VNDProp?.value );
        console.log( 'VND ERate dbvalue:', ce_VNDProp?.dbvalue );
    console.log( 'TWD ERate value:', ce_TWDProp?.value );
        console.log( 'TWD ERate dbvalue:', ce_TWDProp?.dbvalue ); */

    return {};
};

/* export function clearInitialValue(input) {

    console.log("===== CLEAR INITIAL VALUE DEBUG =====");
    console.log("INPUT:", input);
    console.log("INPUT TYPE:", typeof input);

    if (input && typeof input === "object") {
        console.log(
            "INPUT KEYS:",
            Object.keys(input)
        );
    }

    console.log(
        "props:",
        input?.props
    );

    console.log(
        "vmo:",
        input?.vmo
    );

    console.log(
        "subPanelContext:",
        input?.props?.subPanelContext
    );

    console.log("===== DEBUG END =====");

    return {};
} */

export function clearInitialValue(input) {

    console.log("===== CLEAR INITIAL VALUE =====");

    const vmo = input;
    const props = vmo?.props;

    if (!props) {
        console.warn("clearInitialValue: VMO props not found", vmo);
        return {};
    }

    const propertiesToClear = [
        "p99_Cost_Change_Factor",
        "p99_ECN_ID",
        "p99_Comments"
    ];

    propertiesToClear.forEach(propertyName => {

        const prop = props[propertyName];

        if (!prop) {
            console.warn(
                `clearInitialValue: ${propertyName} not found`
            );
            return;
        }

        prop.value = "";
        prop.dbValue = "";

        if (typeof prop.updateViewModelProperty === "function") {
            try {
                prop.updateViewModelProperty("");
            } catch (e) {
                console.warn(
                    `Failed to update ${propertyName}:`,
                    e
                );
            }
        }

        /*
         * Notify AW that the property changed.
         */
        if (typeof prop.onChange === "function") {
            try {
                prop.onChange({
                    target: {
                        value: ""
                    }
                });
            } catch (e) {
                console.warn(
                    `onChange failed for ${propertyName}:`,
                    e
                );
            }
        }

        /*
         * Commit / blur.
         */
        if (typeof prop.onBlur === "function") {
            try {
                prop.onBlur();
            } catch (e) {
                console.warn(
                    `onBlur failed for ${propertyName}:`,
                    e
                );
            }
        }

        console.log(
            `clearInitialValue: ${propertyName} cleared`
        );
    });

    console.log("===== CLEAR INITIAL VALUE END =====");

    return {};
}

/* Update Currency to MYR when condition meet (target value & estimate value) */
export function updateCurrencyToMYR(input) {

    const vmo = input?.vmo ?? input;
    const props = vmo?.props;

    if (!props?.p99_Currency) {
        console.warn("p99_Currency not found");
        return {};
    }

    const currencyProp = props.p99_Currency;

    if (typeof currencyProp.update !== "function") {
        console.warn("currencyProp.update is not available");
        return {};
    }

    try {

        currencyProp.update(
            "MYR", null,
            {markModified: true, runValidation: true}
        );
		console.log("value:", currencyProp.value);
		console.log("uiValue:", currencyProp.fielddata?.uiValue);
		
		currencyProp.value = "MYR";
		if (currencyProp.fielddata) {
			currencyProp.fielddata.uiValue = "MYR";
			currencyProp.fielddata.uiValues = ["MYR"];
			currencyProp.fielddata.displayValues = ["MYR"];
		}
    } catch (error) {
        console.error("Failed to update currency:", error);
    }

    return {
        currency: "MYR"
    };
}

/* Update AWC_Currency (String) to MYR when condition meet (target value & estimate value) */
export function updateAwcCurrencyToMYR(input) {

	console.log("===== UPDATE AWC CURRENCY TO MYR ====="); 

	const currency = "MYR";
	console.log( "Setting awc_Currency to:", currency );

    return {
        currency: currency
    };
}

function updateRMValue(props, sourceKey, targetKey) {

    const exchangeRates = {
        MYR: props.p99_cer_MYR,
        USD: props.p99_cer_USD,
        JPY: props.p99_cer_JPY,
        THB: props.p99_cer_THB,
        IDR: props.p99_cer_IDR,
        SGD: props.p99_cer_SGD,
        CNY: props.p99_cer_CNY,
        EUR: props.p99_cer_EUR,
        KRW: props.p99_cer_KRW,
        PHP: props.p99_cer_PHP,
        INR: props.p99_cer_INR,
        VND: props.p99_cer_VND,
        TWD: props.p99_cer_TWD
    };

    const currency = props.p99_Currency?.value;

    console.log("Currency =", currency);

    // Get USD-based exchange rates
    const myrRate = parseFloat(
        exchangeRates.MYR?.dbValue ?? exchangeRates.MYR?.value
    );

    const currencyRate = parseFloat(
        exchangeRates[currency]?.dbValue ?? exchangeRates[currency]?.value
    );

    // Calculate currency-to-MYR conversion rate
    const rate = myrRate / currencyRate;

    console.log("MYR/USD Rate =", myrRate);
    console.log("Currency/USD Rate =", currencyRate);
    console.log("Final MYR Rate =", rate);

    // ─────────────────────────────────────────────
    // READ RAW VALUE FIRST (before parseFloat)
    const rawValue = props[sourceKey]?.value ?? props[sourceKey]?.dbValue;

    const targetProp = props[targetKey];

    if (!targetProp) {
        console.warn(targetKey + " not found");
        return;
    }

    // IF SOURCE IS EMPTY → UPDATE DISPLAY ONLY, DO NOT TOUCH dbValue
    if (rawValue === "" || rawValue === null || rawValue === undefined) {
        targetProp.value = "";   // ✅ clears the visual display
        // ❌ DO NOT set targetProp.dbValue  → property stays clean, TC won't save it
        // ❌ DO NOT call updateViewModelProperty → avoids triggering dirty flag
        return "";
    }
    // ─────────────────────────────────────────────

    const value = parseFloat(rawValue);

    if (!Number.isFinite(value) || !Number.isFinite(rate) || currencyRate === 0) {
        console.warn("Invalid input value or exchange rate");
        return;
    }

    const rmValue = value * rate;
	// Round to 2 decimal places to avoid long floating point strings
    const rmStr = String(Math.round(rmValue * 100) / 100);

    targetProp.value = rmStr;
    targetProp.dbValue = rmStr;

    if (typeof targetProp.updateViewModelProperty === "function") {
        targetProp.updateViewModelProperty(rmStr);
    }

    if (typeof targetProp.onChange === "function") {
        targetProp.onChange({ target: { value: rmStr } });
    }

    if (typeof targetProp.onBlur === "function") {
        targetProp.onBlur();
    }

    console.log(sourceKey, value, "x", rate, "=", rmStr);

    return rmStr;
}



// Reference Value sum
export function calculateRefSum(input) {
    return calculateGenericSum(input, "p99_Variable_Cost", "p99_Tooling_Cost", "p99_Total_Cost", "calculateRefSum");
};

// Target Value sum
export function calculateTVSum(input) {
    return calculateGenericSum(input, "p99_TV_Variable_Cost", "p99_TV_Tooling_Cost", "p99_TV_With_Tooling_Cost", "calculateTVSum");
};

// Latest Value – Internal Estimation sum
export function calculateLVISum(input) {
    return calculateGenericSum(input, "p99_LVI_Variable_Cost", "p99_LVI_Tooling_Cost", "p99_LVI_With_Tooling_Cost", "calculateLVISum");
};

// Latest Value – Vendor Quotation sum
export function calculateLVVSum(input) {
    return calculateGenericSum(input, "p99_LVV_Variable_Cost", "p99_LVV_Tooling_Cost", "p99_LVV_With_Tooling_Cost", "calculateLVVSum");
};

function calculateGenericSum(input, varKey, toolKey, withToolKey, label) {
    const props = input?.props;

    if (!props) {
        console.warn(label + ": no props found", input);
        return { sum: "0" };
    }

    props[varKey].isEditable = true;
    props[toolKey].isEditable = true;
    props[withToolKey].isEditable = true;

    const varCost = getNumeric(props[varKey]);
    const toolCost = getNumeric(props[toolKey]);
    const sum = varCost + toolCost;
    const sumStr = String(sum);

    if (props[withToolKey]) {
        const targetProp = props[withToolKey];
        targetProp.value = sumStr;
        targetProp.dbValue = sumStr;

        if (typeof targetProp.updateViewModelProperty === "function") {
            targetProp.updateViewModelProperty(sumStr);
        }
        if (typeof targetProp.onChange === "function") {
            targetProp.onChange({ target: { value: sumStr } });
        }
        if (typeof targetProp.onBlur === "function") {
            targetProp.onBlur();
        }

        console.log(label + ": property updated & simulated user edit:", sumStr);
    } else {
        console.warn(label + ": " + withToolKey + " property missing");
    }

    console.log(label + ":", varCost, "+", toolCost, "=", sumStr);
    return { sum: sumStr };
};

export function updateAllRMValues(input) {

    const vmo = input?.vmo ?? input;
    const props = vmo?.props;

    if (!props) {
        console.warn("updateAllRMValues: no props found");
        return {};
    }

    rmMappings.forEach(mapping => {
        updateRMValue(
            props,
            mapping.source,
            mapping.target
        );
    });

    return {};
}

export function copyReferenceCostToStage(input) {

    const vmo = input?.vmo ?? input;
    const props = vmo?.props;

    if (!props) {
        console.warn(
            "copyReferenceCostToStage: no props found",
            input
        );
        return {};
    }

    /*
     * ---------------------------------------------------------
     * Determine Cost Stage
     * ---------------------------------------------------------
     */
    const costStageProp = props.p99_Cost_Stage;

    const costStage = costStageProp?.getValue
        ? costStageProp.getValue()
        : costStageProp?.value;

    console.log("===== COPY REFERENCE COST TO STAGE =====");
    console.log("Cost Stage:", costStage);

    let targetMap = null;

    /*
     * Target Value
     */
    if ( costStage === "Target Value" ) 
		{
			targetMap = {
				p99_Total_Cost:				"p99_TV_With_Tooling_Cost",
				p99_Variable_Cost:			"p99_TV_Variable_Cost",
				p99_Tooling_Cost:			"p99_TV_Tooling_Cost",
				p99_Total_Tooling_Cost:		"p99_TV_Total_Tooling_Cost",

				p99_Total_Cost_RM:			"p99_TV_With_Tool_Cost_RM",
				p99_Variable_Cost_RM:		"p99_TV_Variable_Cost_RM",
				p99_Tooling_Cost_RM:		"p99_TV_Tool_Cost_RM",
				p99_Total_Tooling_Cost_RM:	"p99_TV_Total_Tool_Cost_RM"
			};
		}

    /*
     * DRE Estimation
     */
    else if ( costStage === "DRE Estimation - P Change" || costStage === "DRE Estimation - PR Change" || costStage === "DRE Estimation - SOP" )
		{
			targetMap = {

				p99_Total_Cost:				"p99_LVI_With_Tooling_Cost",
				p99_Variable_Cost:			"p99_LVI_Variable_Cost",
				p99_Tooling_Cost:			"p99_LVI_Tooling_Cost",
				p99_Total_Tooling_Cost:		"p99_LVI_Total_Tooling_Cost",

				p99_Total_Cost_RM:			"p99_LVI_With_Tool_Cost_RM",
				p99_Variable_Cost_RM:		"p99_LVI_Variable_Cost_RM",
				p99_Tooling_Cost_RM:		"p99_LVI_Tool_Cost_RM",
				p99_Total_Tooling_Cost_RM:	"p99_LVI_Total_Tool_Cost_RM"
			};
		}

    /*
     * Vendor Quotation
     */
    else if ( costStage === "Vendor Quotation - SOR" || costStage === "Vendor Quotation - P Change" || costStage === "Vendor Quotation - PR Change" || costStage === "Vendor Quotation - SOP" ) 
		{
			targetMap = {

				p99_Total_Cost:				"p99_LVV_With_Tooling_Cost",
				p99_Variable_Cost:			"p99_LVV_Variable_Cost",
				p99_Tooling_Cost:			"p99_LVV_Tooling_Cost",
				p99_Total_Tooling_Cost:		"p99_LVV_Total_Tooling_Cost",

				p99_Total_Cost_RM:			"p99_LVV_With_Tool_Cost_RM",
				p99_Variable_Cost_RM:		"p99_LVV_Variable_Cost_RM",
				p99_Tooling_Cost_RM:		"p99_LVV_Tool_Cost_RM",
				p99_Total_Tooling_Cost_RM:	"p99_LVV_Total_Tool_Cost_RM"
			};
		}

    /*
     * ---------------------------------------------------------
     * No matching stage
     * ---------------------------------------------------------
     */
    if (!targetMap) {

        console.log("No reference-cost target mapping for:", costStage);
        console.log("===== COPY REFERENCE COST TO STAGE END =====");

        return {
            updated: false,
            costStage: costStage
        };
    }

    /*
     * ---------------------------------------------------------
     * Copy reference values
     * ---------------------------------------------------------
     */
    Object.keys(targetMap).forEach(sourceKey => {

        const targetKey = targetMap[sourceKey];

        const sourceProp = props[sourceKey];
        const targetProp = props[targetKey];

        if (!sourceProp) {
            console.warn(`Source property not found: ${sourceKey}`);
            return;
        }

        if (!targetProp) {
            console.warn(`Target property not found: ${targetKey}`);
            return;
        }

        /*
         * Get source value.
         *
         * getValue() is preferred because it normally
         * represents the current edited value.
         */
        const rawVal = typeof sourceProp.getValue === "function"
            ? sourceProp.getValue()
            : sourceProp.value;

        const valStr = String(rawVal ?? "");

        /*
         * Make target editable.
         */
        targetProp.isEditable = true;

        /*
         * Update target property.
         */
        targetProp.value = valStr;
        targetProp.dbValue = valStr;

        /*
         * Update ViewModel property if available.
         */
        if (
            typeof targetProp.updateViewModelProperty ===
            "function"
        ) {
            try {

                targetProp.updateViewModelProperty(
                    valStr
                );
            } catch (e) {

                console.warn(
                    `updateViewModelProperty failed for ${targetKey}`,
                    e
                );
            }
        }

        /*
         * Trigger change event.
         */
        if (
            typeof targetProp.onChange === "function"
        ) {
            try {
                targetProp.onChange({
                    target: {
                        value: valStr
                    }
                });
            } catch (e) {
                console.warn(
                    `onChange failed for ${targetKey}`,
                    e
                );
            }
        }

        /*
         * Trigger blur so AW treats the property
         * similarly to a normal UI edit.
         */
        if (
            typeof targetProp.onBlur === "function"
        ) {
            try {

                targetProp.onBlur();
            } catch (e) {
                console.warn(
                    `onBlur failed for ${targetKey}`,
                    e
                );
            }
        }

        console.log(`copyReferenceCostToStage: ${sourceKey} → ${targetKey} = ${valStr}`);
    });

    console.log("===== COPY REFERENCE COST TO STAGE END =====");

    return {
        updated: true,
        costStage: costStage
    };
}

export function copyRMToNative(input) {

    console.log("===== COPY RM TO NATIVE =====");

    const vmo = input?.vmo ?? input;
    const props = vmo?.props;

    if (!props) {
		console.warn(
			"copyRMToNative: VMO props not found", vmo
        );
        return {};
    }

    /*
     * RM → Native mapping
     */
    const mappings = {
        p99_Total_Cost_RM:			"p99_Total_Cost",
        p99_Variable_Cost_RM:		"p99_Variable_Cost",
        p99_Tooling_Cost_RM:		"p99_Tooling_Cost",
        p99_Total_Tooling_Cost_RM:	"p99_Total_Tooling_Cost"
    };

    Object.keys(mappings).forEach(rmProperty => {

        const nativeProperty = mappings[rmProperty];
        const rmProp = props[rmProperty];
        const targetProp = props[nativeProperty];

        if (!rmProp) {
            console.warn(
                `copyRMToNative: ${rmProperty} not found`
            );
            return;
        }

        if (!targetProp) {
            console.warn(
                `copyRMToNative: ${nativeProperty} not found`
            );
            return;
        }

        /*
         * Read RM value.
         */
        const rmRaw =
            typeof rmProp.getValue === "function"
                ? rmProp.getValue()
                : rmProp.dbValue ?? rmProp.value;

        if (
            rmRaw === undefined ||
            rmRaw === null ||
            rmRaw === ""
        ) {
            console.log(
                `copyRMToNative: ${rmProperty} is empty`
            );
            return;
        }

        const rmValue = String(rmRaw);

        console.log(
            `${rmProperty} → ${nativeProperty}:`,
            rmValue
        );

        /*
         * Update native property.
         */
        targetProp.dbValue = rmValue;
        targetProp.value = rmValue;

        /*
         * Update AW ViewModel.
         */
        if (
            typeof targetProp.updateViewModelProperty ===
            "function"
        ) {
            try {
                targetProp.updateViewModelProperty(
                    rmValue
                );
            } catch (e) {
                console.warn(
                    `updateViewModelProperty failed for ${nativeProperty}:`,
                    e
                );
            }
        }

        /*
         * IMPORTANT:
         *
         * Trigger onChange so AW treats the
         * property as changed.
         */
		if (
            typeof targetProp.onChange ===
            "function"
        ) {
            try {
                targetProp.onChange({
                    target: {
                        value: rmValue
                    }
                });
                console.log(
                    `${nativeProperty}: onChange() executed`
                );
            } catch (e) {
                console.warn(
                    `onChange failed for ${nativeProperty}:`,
                    e
                );
            }
        }

        /*
         * IMPORTANT:
         *
         * Trigger onBlur to commit the
         * programmatic edit.
         */
        if (
            typeof targetProp.onBlur ===
            "function"
        ) {
            try {
                targetProp.onBlur();
                console.log(
                    `${nativeProperty}: onBlur() executed`
                );
            } catch (e) {
                console.warn(
                    `onBlur failed for ${nativeProperty}:`,
                    e
                );
            }
        }
        console.log(`copyRMToNative: ${nativeProperty} updated = ${rmValue}`);
    });
	
    console.log("===== COPY RM TO NATIVE END =====");

    return {};
}

function applyDelta(vmo, deltaProperty, targetProperty) {

    console.log("===== APPLY COST DELTA =====");
    console.log("VMO:", vmo);
    console.log("Delta property:", deltaProperty);
    console.log("Target property:", targetProperty);

    const props = vmo?.props;

    if (!props) {
        console.warn(
            "applyDelta: VMO props not found",
            vmo
        );
        return {};
    }

    const deltaProp = props[deltaProperty];
    const targetProp = props[targetProperty];

    if (!deltaProp) {
        console.warn(
            `applyDelta: ${deltaProperty} not found`
        );
        return {};
    }

    if (!targetProp) {
        console.warn(
            `applyDelta: ${targetProperty} not found`
        );
        return {};
    }

    /*
     * =========================================================
     * 1. READ DELTA
     * =========================================================
     *
     * Delta is stored directly in the VMO property.
     *
     * Prefer dbValue.
     */
    const deltaRaw =
        deltaProp.dbValue ??
        deltaProp.value;

    const deltaValue = parseFloat(deltaRaw);

    console.log(
        "Delta raw:",
        deltaRaw
    );

    console.log(
        "Delta value:",
        deltaValue
    );

    if (isNaN(deltaValue)) {

        console.log(
            `applyDelta: Invalid delta for ${deltaProperty}:`,
            deltaRaw
        );

        return {};
    }

    /*
     * =========================================================
     * 2. READ CURRENT NATIVE VALUE
     * =========================================================
     */
    const currentRaw =
        typeof targetProp.getValue === "function"
            ? targetProp.getValue()
            : targetProp.dbValue;

    const currentValue =
        parseFloat(currentRaw) || 0;

    /*
     * =========================================================
     * 3. CALCULATE NEW VALUE
     * =========================================================
     *
     * Example:
     *
     * Native = 100
     * Delta  = 50
     *
     * Result = 150
     */
    const newValue =
        Math.round(
            (currentValue + deltaValue) * 100
        ) / 100;

    console.log(
        `${targetProperty}:`,
        "Current =", currentValue,
        "Delta =", deltaValue,
        "New =", newValue
    );

    /*
     * =========================================================
     * 4. UPDATE NATIVE PROPERTY
     * =========================================================
     */
    targetProp.dbValue = String(newValue);

    /*
     * Keep value synchronized where available.
     */
    if ("value" in targetProp) {
        targetProp.value = String(newValue);
    }

    /*
     * Notify Active Workspace.
     */
    if (
        typeof targetProp.updateViewModelProperty === "function"
    ) {
        try {

            targetProp.updateViewModelProperty(
                String(newValue)
            );

        } catch (e) {

            console.warn(
                `updateViewModelProperty failed for ${targetProperty}:`,
                e
            );
        }
    }

    /*
     * Trigger change.
     */
    if (typeof targetProp.onChange === "function") {

        try {

            targetProp.onChange({
                target: {
                    value: String(newValue)
                }
            });

        } catch (e) {

            console.warn(
                `onChange failed for ${targetProperty}:`,
                e
            );
        }
    }

    /*
     * Trigger blur / commit.
     */
    if (typeof targetProp.onBlur === "function") {

        try {

            targetProp.onBlur();

        } catch (e) {

            console.warn(
                `onBlur failed for ${targetProperty}:`,
                e
            );
        }
    }

    console.log(
        `${targetProperty} updated successfully`
    );


    /*
     * =========================================================
     * 5. CLEAR DELTA PROPERTY
     * =========================================================
     *
     * Important:
     *
     * Do NOT only modify:
     *
     *     deltaProp.dbValue = "";
     *
     * because the AW widget may still display the old value.
     *
     * Instead, update the VMO property and notify AW.
     */
    console.log(
        `Clearing ${deltaProperty}...`
    );

    deltaProp.dbValue = "";
    deltaProp.value = "";

    /*
     * Update ViewModel.
     */
    if (
        typeof deltaProp.updateViewModelProperty === "function"
    ) {

        try {

            deltaProp.updateViewModelProperty("");

        } catch (e) {

            console.warn(
                `Failed to update ${deltaProperty}:`,
                e
            );
        }
    }

    /*
     * Trigger change event.
     */
    if (typeof deltaProp.onChange === "function") {

        try {

            deltaProp.onChange({
                target: {
                    value: ""
                }
            });

        } catch (e) {

            console.warn(
                `onChange failed while clearing ${deltaProperty}:`,
                e
            );
        }
    }

    /*
     * Trigger blur.
     */
    if (typeof deltaProp.onBlur === "function") {

        try {

            deltaProp.onBlur();

        } catch (e) {

            console.warn(
                `onBlur failed while clearing ${deltaProperty}:`,
                e
            );
        }
    }

    /*
     * Final diagnostic.
     */
    console.log(
        `After clear ${deltaProperty}:`,
        "dbValue =", deltaProp.dbValue,
        "value =", deltaProp.value
    );

    console.log(
        `applyDelta: ${deltaProperty} cleared`
    );

    console.log(
        "===== APPLY COST DELTA END ====="
    );

    return {
        value: newValue
    };
}


/*
 * =============================================================
 * VARIABLE COST DELTA
 *
 * p99_VarCost_Delta
 *          ↓
 * p99_Variable_Cost
 * =============================================================
 */
export function applyVariableCostDelta(input) {

    const vmo = input?.vmo ?? input;

    return applyDelta(
        vmo,
        "p99_VarCost_Delta",
        "p99_Variable_Cost"
    );
}


/*
 * =============================================================
 * TOOLING COST DELTA
 *
 * p99_ToolCost_Delta
 *          ↓
 * p99_Tooling_Cost
 * =============================================================
 */
export function applyToolingCostDelta(input) {

    const vmo = input?.vmo ?? input;

    return applyDelta(
        vmo,
        "p99_ToolCost_Delta",
        "p99_Tooling_Cost"
    );
}


/*
 * =============================================================
 * TOTAL TOOLING COST DELTA
 *
 * p99_TotalToolCost_Delta
 *          ↓
 * p99_Total_Tooling_Cost
 * =============================================================
 */
export function applyTotalToolingCostDelta(input) {

    const vmo = input?.vmo ?? input;

    return applyDelta(
        vmo,
        "p99_TotalToolCost_Delta",
        "p99_Total_Tooling_Cost"
    );
}


export function inspectCostDeltaInput(input) {

    console.log("===== INSPECT =====");
    console.log("Input:", input);
    console.log("Input type:", typeof input);
    console.log("Input.delta:", input?.delta);
    console.log("Input.vmo:", input?.vmo);
    console.log("Input.vmo.props:", input?.vmo?.props);
    console.log("===== INSPECT END =====");

    return {};

}

export default exports = {
    logCExchangeR,
	clearInitialValue,
	inspectCostDeltaInput,
	applyDelta,
	applyVariableCostDelta,
	applyToolingCostDelta,
	applyTotalToolingCostDelta,
	updateCurrencyToMYR,
	updateAwcCurrencyToMYR,
    updateRMValue,
	calculateRefSum,
    calculateTVSum,
    calculateLVISum,
    calculateLVVSum,
    updateAllRMValues,
	copyReferenceCostToStage,
	copyRMToNative
}