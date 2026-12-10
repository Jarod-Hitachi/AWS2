
// Copyright (c) 2026 HSS
/**
 * @module js/propeditUtils
 *
 * Exports:
 *  - copyStrToInt(input)
 */

import { getBaseUrlPath } from 'app';
import _ from 'lodash';
import $ from 'jquery';
import cdm from 'soa/kernel/clientDataModel';
import cfgSvc from 'js/configurationService';
import appCtxSvc from 'js/appCtxService';
import uwPropertySvc from 'js/uwPropertyService';
import modelPropSvc from 'js/modelPropertyService';
import viewModelObjectService from 'js/viewModelObjectService';
import editHandlerService from 'js/editHandlerService';


var exports = {};


export function setIntValue( input ) {

    console.log( 'input=', input );

    const moq = String(
        input?.data?.awc_ERP_MOQ?.dbValue ?? ''
    ).trim();

    const packQty = String(
        input?.data?.awc_ERP_PackQty?.dbValue ?? ''
    ).trim();

    console.log( 'awc_ERP_MOQ=', moq );
    console.log( 'awc_ERP_PackQty=', packQty );

    return {
        moq: moq,
        packQty: packQty
    };
};

/**
  * This method is used to get the LOV values of ColorSuffix.
  * @param {Object} response the response of the getLov soa
  * @returns {Object} value the LOV value
  */

export let getColorSuffixLov = function( response ) {
	console.log("Loading Color Suffix LOV");
    return response.lovValues.map( function( obj ) {
        return {
            propDisplayValue: obj.propDisplayValues.lov_values[ 0 ],
            propDisplayDescription: obj.propDisplayValues.lov_value_descriptions ? obj.propDisplayValues.lov_value_descriptions[ 0 ] : obj.propDisplayValues.lov_values[ 0 ],
            propInternalValue: obj.propInternalValues.lov_values[ 0 ]
        };
    } );
/*     const lovValues = response?.lovValues || [];
    const valueProp =
        response?.behaviorData?.columnNames?.lovValueProp;

    return lovValues.map( obj => ( {

        propDisplayValue:
            obj.propDisplayValues?.[ valueProp ]?.[0],

        propInternalValue:
            obj.propInternalValues?.[ valueProp ]?.[0],

        // use object_name as description if available
        propDisplayDescription:
            obj.propDisplayValues?.object_name?.[0],

        dispValue:
            obj.propDisplayValues?.[ valueProp ]?.[0]
    } ) ); */
};

export function setColorSuffixStr( input ) {

    console.log( 'input=', input );

    const selectedColorSuffix = String(
        input?.data?.aw_SelColSuff?.dbValue ?? ''
    ).trim();

    console.log( 'aw_SelColSuff=', selectedColorSuffix );


    return {
        selectedColorSuffix: selectedColorSuffix
    };
};

/**
 * Generate a preferred choice array
 *
 * @return {Object} - values
 */
export let getPropColorSuffix = function( input ) {

    const vmo = input?.vmo ?? input;
    const props = vmo?.props;

    if( !props ) {
        console.warn( 'getPropColorSuffix: no props found', input );
        return {
            preferredChoices: []
        };
    }

    const rawValue =
        props.bl_P99_CommonItemRevision_p99_ColorSuffixStr?.value || '';

    console.log( 'rawValue =', rawValue );

    const colorSuffix = rawValue
        .split( ',' )
        .map( x => x.trim() )
        .filter( Boolean );

    console.log( 'colorSuffix =', colorSuffix );

    const preferredChoices = colorSuffix.map( code => ( {
        propDisplayValue: code,
        propInternalValue: code
    } ) );

    console.log( 'preferredChoices =', preferredChoices );

    return {
        preferredChoices
    };
};

export let updateColorSuffixValArr = ( labelToUpdate, { dbValue } ) => {
    return { ...labelToUpdate, dbValue, uiValue: dbValue.join( ',' ) };
};

// default export (for AW deps)
export default {
    setIntValue,
	getColorSuffixLov,
	getPropColorSuffix,
	updateColorSuffixValArr,
	setColorSuffixStr
};

