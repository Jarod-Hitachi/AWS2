// @<COPYRIGHT>@
// ==================================================
// Copyright 2021.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@
import _ from 'lodash';
import localeService from 'js/localeService';
import dataManagementService from 'soa/dataManagementService';
import AwPromiseService from 'js/awPromiseService';
import TypeDisplayNameService from 'js/typeDisplayName.service';
import cdm from 'soa/kernel/clientDataModel';


function getValueToUpdateInContext( mbmContext, value, contextKey ) {
    let isConfigurationChanged = {};
    isConfigurationChanged[contextKey] = value;
    updateValueToContext( mbmContext, { isConfigurationChanged: isConfigurationChanged } );
}
/**
 *
 * @param {String} resource resource name
 * @param {String} key key
 * @param {Array} params param
 * @returns {String} message
 */
function getMessage( resource, key, params ) {
    return localeService.getLocalizedText( resource, key ).then( function( msg ) {
        msg && params && params.forEach( function( item, index ) {
            msg = msg.replace( `{${index}}`, params[index] );
        } );
        return msg;
    } );
}
/**
 *
 * @param {*} context context
 * @param {*} propName propName
 * @returns {Object} object
 */
function getContextValue( context, propName ) {
    return context ? context.getValue()[propName] : null;
}

/**
 *
 * @param {Object} value value to update in context
 * @param {String} propName propName
 * @returns {object} object
 */
function getValueToUpdate( value, propName ) {
    let objToUpdate = {};
    objToUpdate[propName] = value;
    return objToUpdate;
}


/**
 *
 * @param {Object} targetContext targetContext
 * @param {Object} updatedValues updatedValues
 */
function updateValueToContext( targetContext, updatedValues ) {
    if ( targetContext ) {
        let targetContextValue = { ...targetContext.getValue() };
        let newValues = Object.assign( targetContextValue, updatedValues );
        targetContext.update( newValues );
    }
}

/**
 *
 * @param {Object} targetContext targetContext
 * @param {Array} propNames propNames
 * @param {String} contextKey contextKey
 */
function clearFromContext( targetContext, propNames, contextKey ) {
    if ( targetContext && propNames ) {
        let targetContextValue = targetContext.getValue();
        for( const propName of propNames ) {
            if ( contextKey ) {
                if ( targetContextValue[propName] ) {
                    delete  targetContextValue[propName][contextKey];
                }
            }else{
                delete targetContextValue[propName];
            }
        }
        targetContext.update( targetContextValue );
    }
}

/**
 *
 * @param {Array} objects objects
 * @param {Array} propsName propsName
 */
function getPropertiesFor( objects, propsName ) {
    if( !objects ) {
        return AwPromiseService.instance.resolve();
    }
    if( !Array.isArray( objects ) ) {
        objects = [ objects ];
    }
    const uids = objects.map(  ( selectedVMO ) => { return selectedVMO.uid; } );
    return dataManagementService.getPropertiesUnchecked(  objects, propsName ).then( () => {
        return AwPromiseService.instance.resolve();
    } );
    return AwPromiseService.instance.promise();
}

/**
 * Get display Names for remove level
 * @param {selectedElement} selectedElement
 * @return {Array} displayNames
 */
function getParentChildNameForSelectedObject( selectedElement ) {
    var displayNames = {
    };
    displayNames.childName = TypeDisplayNameService.instance.getDisplayName( selectedElement );
    var parentElem = cdm.getObject( selectedElement.props.awb0Parent.dbValues[ 0 ] );
    displayNames.ParentName = TypeDisplayNameService.instance.getDisplayName( parentElem );
    return displayNames;
}

export default  {
    getPropertiesFor,
    getContextValue,
    getValueToUpdate,
    updateValueToContext,
    clearFromContext,
    getMessage,
    getValueToUpdateInContext,
    getParentChildNameForSelectedObject
};
