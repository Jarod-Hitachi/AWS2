// Copyright (c) 2022 Siemens

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/mcadCommandHelper
 *
 * @namespace mcadCommandHelper
 */
import _ from 'lodash';

var exports = {};

/**
 * @memberof mcadCommandHelper
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 *
 * @return {IModelObjectArray} Supported objects.
 */
export let filterSelectedObjectByOpenSupportedTypes = function( selectedObjects, openSupportedTypes ) {
    if( !_.isEmpty( selectedObjects ) ) {
        var filterObjects = _.filter( selectedObjects, function( selectedObject ) {
            return _.intersection( openSupportedTypes, selectedObject.modelType.typeHierarchyArray ).length > 0;
        } );

        if( filterObjects && filterObjects.length > 0 ) {
            return filterObjects;
        }
        return null;
    }
    return null;
};

export default exports = {
    filterSelectedObjectByOpenSupportedTypes
};
