// @<COPYRIGHT>@
// ==================================================
// Copyright 2024.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/epRelatedObjectService
 */

const relatedObjectsInputsMap = new Map();

/**
 * Has related objects inputs
 *
 * @returns {Boolean} are there related objects inputs
 */
export function hasRelatedObjectsInputs() {
    return relatedObjectsInputsMap.size > 0;
}

/**
 * Register related objects input
 *
 * @param {String} keyName a unique name to register
 * @param {ObjectArray} relatedObjects the related objects
 */
export function registerRelatedObjectsInput( keyName, relatedObjects ) {
    if( relatedObjects && typeof keyName === 'string' ) {
        relatedObjectsInputsMap.set( keyName, Array.isArray( relatedObjects ) ? relatedObjects : [ relatedObjects ] );
    }
}

/**
 * get the relatedObjectsInput values as set
 *
 * @param {ObjectArray} relatedObjects the related objects
 *
 * @returns {ObjectSet} relatedObjects set
 */
export function getRelatedObjectsInput( relatedObjects ) {
    relatedObjects = relatedObjects ? relatedObjects : {};
    relatedObjectsInputsMap.forEach( value => relatedObjects.push( ...value ) );
    return relatedObjects;
}

/**
 * Unregister related objects input key
 *
 * @param {String} keyName the keyName to unregister
 */
export function unregisterRelatedObjectsInput( keyName ) {
    relatedObjectsInputsMap.delete( keyName );
}

export default {
    hasRelatedObjectsInputs,
    registerRelatedObjectsInput,
    getRelatedObjectsInput,
    unregisterRelatedObjectsInput
};
