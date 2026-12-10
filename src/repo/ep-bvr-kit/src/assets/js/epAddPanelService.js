// Copyright (c) 2023 Siemens

import viewModelObjectService from 'js/viewModelObjectService';
import epCreateObjService from 'js/epCreateObjectService';
import soaService from 'soa/kernel/soaService';
import mfeTypeUtils from 'js/utils/mfeTypeUtils';
import preferenceSvc from 'soa/preferenceService';
import _ from 'lodash';
import awPromiseSvc from 'js/awPromiseService';
import cdm from 'soa/kernel/clientDataModel';
import {
    constants as epBvrConstants
} from 'js/epBvrConstants';
import $ from 'jquery';
/**
 * @module js/epAddPanelService
 */
/**
 * array of default tabs
 */
const TABS = [ 'new', 'palette', 'search', 'classification' ];
/**
 * @param {String} tabsToExclude comma separated tabs to be excluded
 * @returns {String} comma separated visible  tabs
 */
function getVisibleTabs( tabsToExclude ) {
    tabsToExclude = !tabsToExclude || _.isEmpty( tabsToExclude ) ? [] : tabsToExclude.split( ',' ).map( tab => tab.trim() );

    return TABS.filter( tab => {
        return tabsToExclude.indexOf( tab ) < 0;
    } ).join();
}

/**
 *@param {Object} panelTitle panelTitle
 * @param {Object} configObjects configObjects{
 *                                  preferenceName: name of preferenceName gives object type,
 *                                  subTypesToExclude: subTypesToExclude,
 *                                  scopeObject: scopeObject,
 *                                  selectedObject: selectedObject,
 *                                  targetAssembly: targetAssembly,
 *                                  isResequenceNeeded: isResequenceNeeded,
 *                                  reloadType: reloadType,
 *                                  cloneType :To decide whether to clone process with associated assembly or not,
 *                                  workpackage: workpackage
 *                                  cloningRulePreference: cloningRulePreference,
 *                                  isValidSelection: To decide the selection of valid object
 *                              }
 * @param {Object} panelConfig  panelConfig {
 *                                  disableMultiSelection: action button willbe disable if true otherwise enable
 *                                  defaultTab: default active tabe,
 *                                  selectioMode: single\multiple
 *                                  tabsToExclude: Array of tabs to exclude from add panel,
 *                                  hideAddMoreButton: if true addmore button will be visible otherwise not
 *                          }
 * @returns {Object} return and object to required to open ep add panel
 */
function getAddPanelData( panelTitle, configObjects, panelConfig, occContext ) {
    let selectionUid = configObjects.selectedObject ? configObjects.selectedObject.uid : null;
    let headerObjectName;
    let selectionVMO;
    if( selectionUid ) {
        selectionVMO = viewModelObjectService.createViewModelObject( cdm.getObject( selectionUid ) );
        let parentUid = selectionVMO.props.bl_parent.dbValues[ 0 ];
        let parentVMO = viewModelObjectService.createViewModelObject( parentUid );
        let headerVmo = mfeTypeUtils.isOfType( configObjects.selectedObject, epBvrConstants.MFG_BVR_OPERATION ) ? parentVMO : selectionVMO;
        headerObjectName = headerVmo.props.object_string.uiValues[ 0 ];
    }
    if( occContext && occContext.update && typeof occContext.update === 'function' && ( !occContext.selectedObjects || occContext.selectedObjects[ 0 ] && occContext.selectedObjects[ 0 ].uid !==
            selectionUid ) ) {
        let newOccContext = { ...occContext };
        newOccContext.selectedObjects = [ selectionVMO ];
        occContext.update( newOccContext );
    }
    let panelContext = {
        objectBaseType: configObjects.objectBaseType,
        selectedObject: selectionVMO,
        scopeObject: configObjects.scopeObject,
        supportedTypePreferenceName: configObjects.supportedTypePreferenceName,
        subTypesExcludeToCreate: configObjects.subTypesExcludeToCreate,
        headerObjectName: headerObjectName,
        isResequenceNeeded: configObjects.isResequenceNeeded,
        reloadType: configObjects.reloadType,
        supportedTypesForPallete: configObjects.supportedTypesForPallete,
        targetAssembly: configObjects.targetAssembly,
        panelTitle: panelTitle,
        cloneType: configObjects.cloneType,
        workPackage: configObjects.workpackage,
        subTypesExcludeToSearch: configObjects.subTypesExcludeToSearch,
        objectTypesToSearch: configObjects.objectTypesToSearch,
        preferenceSuffixForTypesToSearch: configObjects.preferenceSuffixForTypesToSearch,
        cloningRulePreference: configObjects.cloningRulePreference,
        isValidSelection: configObjects.isValidSelection  !== undefined ? configObjects.isValidSelection : true

    };
    panelContext = Object.assign( panelContext, panelConfig );
    return {
        panelTitle: panelTitle,
        panelContext: panelContext
    };
}

/**
 *
 * @param {String} objectBaseType response object
 * @param {String} subTypesExcludeToCreate array of subtype exclusion from createList,
 * @param {String} typePreferenceNameToCreate name of the preference that gives base type to create
 * @param {String} errorMessage errorMessage
 * @returns {Object} preferred type and filter
 */
function getAllowedTypesToCreate( objectBaseType, subTypesExcludeToCreate, typePreferenceNameToCreate, errorMessage ) {
    return epCreateObjService.ensureCreateObjectTypesLoadedJs( objectBaseType, subTypesExcludeToCreate, typePreferenceNameToCreate, errorMessage ).then( allowedTypeObjects => {
        let allowedTypes = [];
        if( allowedTypeObjects && allowedTypeObjects.length > 0 ) {
            allowedTypeObjects.forEach( obj => {
                allowedTypes.push( obj.name );
            } );
            return allowedTypes.join();
        }
        return null;
    } );
}
/**
 *
 * @param {String} objectBaseType base type
 * @param {Array} objectTypesToSearch object types to search
 * @param {Array} subTypesExcludeToSearch subType to exclude from Srarch
 * @param {String} typePreferenceNameToSearchSuffix search type  add to search preference name as suffix
 * @returns {String} comma separated search type
 */
function getAllowedTypesToSearch( objectBaseType, objectTypesToSearch, subTypesExcludeToSearch, typePreferenceNameToSearchSuffix, supportedTypesForPallete ) {
    if( typePreferenceNameToSearchSuffix ) {
        let prefName = `EP_SearchSubtypesFor${typePreferenceNameToSearchSuffix}`;
        return preferenceSvc.getStringValues( [ prefName ] )
            .then( ( values = [] ) => {
                return values.join();
            } );
    }
    let deferred = awPromiseSvc.instance.defer();
    if( objectTypesToSearch && !_.isEmpty( objectTypesToSearch ) ) {
        deferred.resolve( objectTypesToSearch.join() );
        return deferred.promise;
    }

    if( !objectBaseType && ( !objectTypesToSearch || _.isEmpty( objectTypesToSearch ) ) ) {
        deferred.resolve();
        return deferred.promise;
    }
    let inputData = {
        input: [ {
            boTypeName: objectBaseType + 'Revision',
            exclusionBOTypeNames: subTypesExcludeToSearch
        } ]
    };
    return soaService.postUnchecked( 'Core-2010-04-DataManagement', 'findDisplayableSubBusinessObjectsWithDisplayNames', inputData ).then( response => {
        let searchTypes = [];
        if( response && response.output && response.output.length > 0 ) {
            response.output.forEach( subType => {
                subType.displayableBOTypeNames.forEach( rev => {
                    searchTypes.push( rev.boName );
                } );
            } );
        }
        if( searchTypes.length === 0 ) {
            searchTypes.push( objectBaseType + 'Revision' );
        }
        if( supportedTypesForPallete && !_.isEmpty( supportedTypesForPallete ) ) {
            searchTypes = searchTypes.concat( supportedTypesForPallete );
        }
        return searchTypes.join();
    } );
}

/**
 *
 * @param {Array} selectedObjects selectedObjects
 * @param {Array} allowedSearchTypes allowedSearchTypes
 * @param {Boolean} disableMultiSelection disable multi selection if true otherwise false
 * @returns {Boolean} true if same type object selected and supported objectTypes otherwise false
 */
function isValidObjectsSelected( selectedObjects, allowedSearchTypes, disableMultiSelection ) {
    if ( disableMultiSelection === 'true' ) {
        disableMultiSelection = true;
    } else if ( disableMultiSelection === 'false' ) {
        disableMultiSelection =  false;
    }
    if( !selectedObjects || selectedObjects.length === 0 ) {
        return false;
    }
    if( selectedObjects.length > 1 && disableMultiSelection ) {
        return false;
    }
    let allowedTypes = allowedSearchTypes.split( ',' );
    return selectedObjects.every( ( object ) => {
        return allowedTypes.indexOf( object.type ) > -1;
    } );
}

/**
 *
 * @param {Object} fields eg. input text field
 * @param {String} updatedProps properties to update e.g {name:updated value}
 */
function updateProperty( fields, updatedProps ) {
    fields.update( updatedProps );
}

/**
 *
 * @param {String} inputFieldName field name to focus
 */
function focusInputField( inputFieldName ) {
    const inputField = $( '.epAddPanel textarea[name=' + inputFieldName + ']' );
    setTimeout( () => {
        inputField.trigger( 'focus' );
        inputField.trigger( 'select' );
    }, 0 );
}

export default {
    getAddPanelData,
    getVisibleTabs,
    getAllowedTypesToCreate,
    getAllowedTypesToSearch,
    isValidObjectsSelected,
    updateProperty,
    focusInputField
};
