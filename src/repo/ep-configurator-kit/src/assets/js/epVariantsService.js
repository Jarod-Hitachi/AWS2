// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Service for variants
 *
 * @module js/epVariantsService
 */
import epLoadService from 'js/epLoadService';
import AwPromiseService from 'js/awPromiseService';
import epReviseHelper from 'js/epReviseHelper';
import eventBus from 'js/eventBus';
import cdm from 'soa/kernel/clientDataModel';
import _ from 'lodash';

const PCA_INTERNAL_TRIGGER_SAVE = 'Pca0VariantConditionAuthoringGrid.SaveExpressions';

/**
 * Load ACE objects - for AW components
 *
 * @param {*} inputObjects input as BOM line(s)
 * @returns {Array} of contextInfo for popup
 */
export function getVariantContextInfo( inputObjects ) {
    if( inputObjects.every( obj => obj.modelType.typeHierarchyArray.includes( 'Awb0Element' ) ) ) {
        return AwPromiseService.instance.resolve( { selection: inputObjects } );
    }
    return epLoadService.loadAceObjects( inputObjects ).then( aceObjects => {
        const aceToBomLineMap = _.reduce( aceObjects, ( accumulator, value, index ) => ( {
            ...accumulator,
            [value.uid]: inputObjects[index].uid
        } ), {} );
        return { selection: aceObjects, aceToBomLineMap };
    } );
}

/**
 * checkAutoRevise
 * @param {*} expressions expressions
 * @param {*} aceToBomLineMap aceToBomLineMap
 * @returns {Promise} auto revise promise
 */
export function checkAutoRevise( { expressions, dirtyElements }, aceToBomLineMap ) {
    if ( !aceToBomLineMap ) {
        eventBus.publish( PCA_INTERNAL_TRIGGER_SAVE, {} );
        return AwPromiseService.instance.resolve();
    }

    // asking to revise modified objects
    const targets = _.map( _.filter( _.uniqBy( expressions, 'affectedObject' ), ( { affectedObject } ) => _.includes( dirtyElements, affectedObject ) ), ( { affectedObject } ) => cdm.getObject( aceToBomLineMap[affectedObject] ) );
    return epReviseHelper.checkAutoRevise( targets, epReviseHelper.CONSTANTS.EDIT_VARIANT_FORMULA ).then( ( response ) => {
        if( response ) {
            eventBus.publish( PCA_INTERNAL_TRIGGER_SAVE, {} );
        }
        return AwPromiseService.instance.resolve();
    } );
}


export default {
    getVariantContextInfo,
    checkAutoRevise
};
