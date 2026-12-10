// @<COPYRIGHT>@
// ===========================================================================
// Copyright 2018.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ===========================================================================
// @<COPYRIGHT>@

/* global
 define
 */

/**
 * A service that manages the preferences and its category.<br>
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/createPreferencesService
 */

import prefService from 'js/adminPreferencesService';
import adminPreferenceUserUtil from 'js/adminPreferenceUserUtil';
import soaService from 'soa/kernel/soaService';
import cdm from 'soa/kernel/clientDataModel';
import localeService from 'js/localeService';
import cmdPanelService from 'js/commandPanel.service';
import editPrefService from 'js/editAdminPreferenceService';
import appCtxSvc from 'js/appCtxService';
import modelPropertySvc from 'js/modelPropertyService';
import _ from 'lodash';
import eventBus from 'js/eventBus';
import declUtils from 'js/declUtils';


var _localTextBundle = null;

// Allowed Override Instance Scopes for Group/Role/User
var _groupScope = [ 'Group' ];
var _roleScope = [ 'Group', 'Role' ];
var _userScope = [ 'Group', 'Role', 'User' ];

const searchCriteriaCtx = 'ctx.tcadmconsole.searchCriteria';

/**
   * Array of interdependent preferences
   * Only preferences that are not interdependent can be overriden by a user
   */
var _interdependentPreferences = [ 'ColumnsShownPref', 'ColumnWidthsPref', 'ColumnsHiddenPref', '_columns_shown', '_columns_hidden', '_widths_shown', //
    '_widths_hidden', 'ColumnPreferences', 'ColumnWidthPreferences', 'ShownPrefWidth', 'ShownWidthPref', 'ShownWidthsPref', 'HiddenPrefWidth', 'HiddenWidthPref', //
    'HiddenWidthsPref', 'Live Update', 'BMIDE_ALLOW_LIVE_UPDATES', '__LicenseUsage_allotted_usage_days', '__LicenseUsage_allotted_usage_hours', //
    '__LicenseUsage_allotted_grace_days', '__LicenseUsage_allotted_grace_hours', '__LicenseUsage_module_grace_usage', 'PSM_default_configurator_context'
];

/**
   * Creates the new preference definition by calling the setPreferencesDefinition SOA API
   * @param {Object} data - the full data containing input from the user
   * @param {String} errorMessage the string containing the error message for duplicating a preference name
   *
   * @return {Promise} resets the data variables in adminPreferencesService so that the getPreferences SOA can be called
   * to get the new preference and repopulate the _preferenceInstances and _preferenceFilters global variables
   */
export const createPreference = function( data, errorMessage ) {
    var values = data.fnd0PreferenceValues.displayValues;
    if( values && values.length === 1 && values[ 0 ] === '' ) {
        // Older versions 11.5/12.0 treat this as site location. Need to reset to empty array since it is None case.
        values = [];
    }
    if( data.fnd0ValueType.dbValue === 'Date' && values.length > 0 ) {
        // SOA expects date in "DD-MMM-YYYY HH:MM" format. Date-time widget returns date in "YYYY-MM-DD HH:MM" format for non-english locales.
        values = prefService.formatDate( values );
    }
    var setPreferencesInput = {
        preferenceInput: [ {
            definition: {
                name: data.fnd0PreferenceName.dbValue,
                category: data.fnd0ProductArea.dbValue,
                description: data.fnd0Description.dbValue,
                protectionScope: data.fnd0ProtectionScope.dbValue,
                isEnvEnabled: data.fnd0Environment.dbValue,
                type: prefService.convertValueTypeToInt( data.fnd0ValueType.dbValue ),
                isArray: data.fnd0IsMultiValue.dbValue
            },
            values: values
        } ]
    };

    return soaService
        .postUnchecked( 'Administration-2012-09-PreferenceManagement', 'setPreferencesDefinition', setPreferencesInput )
        .then( function( response ) {
            var err = adminPreferenceUserUtil.handleSOAResponseError( response );
            if( !_.isUndefined( err ) ) {
                return adminPreferenceUserUtil.getRejectionPromise( err );
            }
            const prefCntxt = appCtxSvc.getCtx( searchCriteriaCtx );
            const newprefCntxt = { ...prefCntxt };
            newprefCntxt.newPref = data.fnd0PreferenceName.dbValue;
            newprefCntxt.newLocation = exports.getLocationAfterSOACall( values );
            appCtxSvc.updateCtx( searchCriteriaCtx, newprefCntxt );
            return adminPreferenceUserUtil.getResolvePromise();
        } );
};

/**
   * Get the location after creation of preference.
   *
   * @param  {Object} values - values of preference
   *
   * @returns {Object} - Location after creation of preference.
   */
export const getLocationAfterSOACall = function( values ) {
    if( values && values.length > 0 && values[ 0 ].length > 0 ) {
        return _localTextBundle.Site;
    }
    return _localTextBundle.None;
};

/**
   * Creates the new user preference instance by calling the setPreferences2 SOA API, which sets the value for the
   * given preference name
   * @param {Object} data the full data containing input from the user
   *
   * @return {Promise} resets the data variables in adminPreferencesService so that the getPreferences SOA can be called
   * to get the new preference and repopulate the _preferenceInstances and _preferenceFilters global variables
   */
export const createUserOverride = function( data ) {
    var values = data.fnd0PreferenceValues.displayValues;
    var locationObj = data.overrideLocationList.dbValues.length > 1 ? data.fnd0LocationLOV.dbValue : data.fnd0Location.dbValue;

    var preferencesInput = {
        setPreferenceIn: [ {
            location: {
                object: locationObj.object
            },
            preferenceInputs: {
                preferenceName: data.fnd0PreferenceName.dbValue,
                values: values
            }
        } ]
    };

    return soaService
        .postUnchecked( 'Administration-2012-09-PreferenceManagement', 'setPreferencesAtLocations',
            preferencesInput )
        .then( function( response ) {
            var err = adminPreferenceUserUtil.handleSOAResponseError( response );
            if( !_.isUndefined( err ) ) {
                return adminPreferenceUserUtil.getRejectionPromise( err );
            }
            eventBus.publish( 'Preferences.updateUserOverrideCriteriaCtx' );
            eventBus.publish( 'Preferences.setDeleteCtxAction' );
            const prefCntxt = appCtxSvc.getCtx( searchCriteriaCtx );
            const newprefCntxt = { ...prefCntxt };
            newprefCntxt.newPref = data.fnd0PreferenceName.dbValue;
            newprefCntxt.newPrefLoc = locationObj.displayName;
            appCtxSvc.updateCtx( searchCriteriaCtx, newprefCntxt );
            return adminPreferenceUserUtil.getResolvePromise();
        } );
};

/**
   * canAddInstanceAllowed returns true or false If add instance allowed or not
   *
   * @param {String} type parent node type(Group/Role/User)
   * @param {String} protectionScope Protection Scope
   *
   * @returns {boolean} canAddInstance
   */
function canAddInstanceAllowed( type, protectionScope ) {
    var canAddInstance = false;

    switch ( protectionScope ) {
        case 'Group':
            canAddInstance = _groupScope.includes( type );
            break;
        case 'Role':
            canAddInstance = _roleScope.includes( type );
            break;
        case 'User':
            canAddInstance = _userScope.includes( 'User' );
            break;
    }
    return canAddInstance;
}


/**
   * createOverrideLOVList method creates possible override options list on the basis of conditions
   *
   * @param {Array} parents All parents of selected organization tree node
   * @param {Object} selectedPreference Selected Preference from table
   * @param {Array} modelObjectsLocationsForSelectedPreference an array of the locations of preference instances
   *
   * @returns {boolean} canAddInstance
   */
export const createOverrideLOVList = function( parents, selectedPreference, modelObjectsLocationsForSelectedPreference ) {
    var overrideLOVList = [];
    var parentsLength = Object.keys( parents ).length;
    for( var i = 0; i < parentsLength; i++ ) {
        if( parents[i].type !== 'Site' ) {
            var parentLocationName = prefService.generateLocationDisplayName( parents[ i ].object.type, parents[ i ].displayName );
            if ( !modelObjectsLocationsForSelectedPreference.includes( parentLocationName ) ) {
                var canAddInstance = false;
                canAddInstance = canAddInstanceAllowed( parents[ i ].object.type, selectedPreference.props.prf1Scope.dbValue );
                if( canAddInstance ) {
                    overrideLOVList.push( { displayName: parentLocationName, object: parents[ i ].object } );
                }
            }
        }
    }
    return overrideLOVList.reverse();
};

const getLocationsOfModelObjectsForSelectedPreference = function( modelObjects, selectedPreferenceName ) {
    const modelObjectsLocationsForSelectedPreference = [];
    modelObjects.forEach( function( modelObject ) {
        if( modelObject.props.prf1Name.uiValues[0] === selectedPreferenceName ) {
            modelObjectsLocationsForSelectedPreference.push( modelObject.props.prf1Location.uiValues[0] );
        }
    } );
    return modelObjectsLocationsForSelectedPreference;
};

/**
   * Returns a boolean indicating whether the preference is one of the inderdependent preferences
   * @param {String} preferenceName the name of the preference
   *
   * @return {Boolean} true if the preference is an interdependent preference, false otherwise
   */
var isPreferenceInterdependentPreference = function( preferenceName ) {
    var isInterdependentPref = false;
    for( var i = 0; i < _interdependentPreferences.length; i++ ) {
        if( preferenceName.indexOf( _interdependentPreferences[ i ] ) !== -1 ) {
            isInterdependentPref = true;
            break;
        }
    }
    return isInterdependentPref;
};


/**
   * Returns a boolean indicating whether the preference is single or multivalue
   * @param {Array} modelObjectsLocationsForSelectedPreference an array of the locations of preference instances
   *
   * @param {String} locationName a string indicating the location name
   * @return {Boolean} true if the instance exists, false otherwise
   */
var hasPreferenceInstance = function( modelObjectsLocationsForSelectedPreference, locationName ) {
    var hasInstance = false;
    for( var i = 0; i < modelObjectsLocationsForSelectedPreference.length; i++ ) {
        if( modelObjectsLocationsForSelectedPreference[ i ] === locationName ) {
            hasInstance = true;
            break;
        }
    }
    return hasInstance;
};

function getModelObjectsLocations(modelObjects, preferenceName) {
    const uids = modelObjects.map(modelObject => modelObject.uid);
    modelObjects = cdm.getObjects( uids );
    return getLocationsOfModelObjectsForSelectedPreference(modelObjects, preferenceName);
}

function handleNormalUserOverride(modelObjectsLocationsForSelectedPreference, isUserOverrideValid, overrideLOVList) {
    const userObject = adminPreferenceUserUtil.getUserSession().props.user;
    const userLocationName = prefService.generateLocationDisplayName(prefService.getUserType(), userObject.uiValues[0]);

    if( !hasPreferenceInstance( modelObjectsLocationsForSelectedPreference, userLocationName ) ) {
        isUserOverrideValid = true;
        const obj = { type: 'User', uid: userObject.dbValues[0] };
        overrideLOVList.push( { displayName: userLocationName, object: obj } );
    }
    return {isUserOverrideValid, overrideLOVList};
}

function handleAdminOverride(ctxParents, selectedPreference, mObjsLocations, nodeType, nodeName, isUserOverrideValid, overrideLOVList) {
    const selectedTreeNodeLocationName = prefService.generateLocationDisplayName(nodeType, nodeName);

    if( !hasPreferenceInstance( mObjsLocations, selectedTreeNodeLocationName ) ) {
        overrideLOVList = exports.createOverrideLOVList( ctxParents, selectedPreference, mObjsLocations );
        if( overrideLOVList.length > 0 ) {
            isUserOverrideValid = true;
        }
    }
    return {isUserOverrideValid, overrideLOVList};
}

/**
   * Returns a boolean indicating whether a user can override the current selected preference
   * @param {Object} selectedPreference the currently selected preference
   * @param {Object} modelObjects the model objects of the preferences based on search string
   *
   * @return {Boolean} true if user can override the preference value, false otherwise
   */

export const updateUserOverrideCtx = function(selectedPreference, modelObjects) {
    const isSystemAdmin = adminPreferenceUserUtil.isSystemAdmin();
    const isGroupAdmin = adminPreferenceUserUtil.isGroupAdmin();
    const ctxParents = appCtxSvc.getCtx('parents');
    const selectedTreeNode = appCtxSvc.getCtx('selectedTreeNode');
    let isUserOverrideValid = false;
    let overrideLOVList = [];
    let overrideObj = {
        isUserOverrideValid: isUserOverrideValid,
        overrideLOVList: overrideLOVList
    };

    if (modelObjects && selectedPreference && selectedPreference.props.prf1Scope.dbValue !== 'Site') {
        const mObjsLocations = getModelObjectsLocations(modelObjects, selectedPreference.props.prf1Name.dbValue);

        if (!isSystemAdmin && !isGroupAdmin && selectedPreference.props.prf1Scope.dbValue === 'User' &&
            !isPreferenceInterdependentPreference(selectedPreference.props.prf1Name.dbValue)) {
            overrideObj = handleNormalUserOverride(mObjsLocations, isUserOverrideValid, overrideLOVList);
        } else if ((isSystemAdmin || isGroupAdmin) && selectedTreeNode.type !== 'Site' &&
            selectedPreference.props.prf1Scope.dbValue === 'User' !== 'Site' && !isPreferenceInterdependentPreference(selectedPreference.props.prf1Name.dbValue)) {
            overrideObj = handleAdminOverride(ctxParents, selectedPreference, mObjsLocations, selectedTreeNode.object.type, selectedTreeNode.displayName, isUserOverrideValid, overrideLOVList);
        }
    }

    appCtxSvc.updateCtx( 'tcadmconsole.preferences.isUserOverrideValid', overrideObj.isUserOverrideValid );
    appCtxSvc.updateCtx( 'overrideLOVList', overrideObj.overrideLOVList );
    return overrideObj;
};

/**
   * Activate a panel to create preference definition.
   * It will first check any unsaved modifications on summary page.
   * If there is any  unsaved modifications, it will prompt confirmation dialog to save or discard the modifications.
   * If there is NO unsaved modifications, it will open the panel to create preference definition.
   *
   * @param {String} commandId - ID of the command to open. Should map to the view model to activate.
   * @param {String} location - Which panel to open the command in. "aw_navigation" (left edge of screen) or "aw_toolsAndInfo" (right edge of screen)
   * @param {Object} prefCtx - context for the preferences page
   *
   */
export const activateCommandPanel = function( commandId, location, prefCtx, commandContext ) {
    const {dialogAction} = commandContext;
    var hasUnsavedEdits = adminPreferenceUserUtil.checkUnsavedEdits();

    const prefCntxt = appCtxSvc.getCtx( 'ctx.tcadmconsole.preferences' );
    const newprefCntxt = { ...prefCntxt };
    newprefCntxt.isUserOverrideValid = true;
    appCtxSvc.updateCtx( 'ctx.tcadmconsole.preferences', newprefCntxt );

    if( hasUnsavedEdits ) {
        adminPreferenceUserUtil.handleUnsavedEdits( prefCtx );
    } else {
        if(dialogAction){
            let options = {
                view: commandId,
                parent: '.aw-layout-workarea',
                width: 'MEDIUM',
                height: 'FULL',
                isCloseVisible: false
            };
            dialogAction.show( options );
        }
    }
};

/**
   * Activates the user override command panel
   * @param {String} cmdId - id command that we are activating
   * @param {String} location - location of the command
   * @param {Object} selectedRow - selected row( preference ) in table
   * @param {Array} overrideLocationList - List of override options
   * @param {Object} prefCtx - context for the preferences page
   *
   */
export const activateUserOverridePanel = function( cmdId, location, selectedRow, overrideLocationList, prefCtx, commandContext ) {
    const {dialogAction} = commandContext;
    var hasUnsavedEdits = adminPreferenceUserUtil.checkUnsavedEdits();
    if( hasUnsavedEdits ) {
        adminPreferenceUserUtil.handleUnsavedEdits( prefCtx );
    } else {
        if( selectedRow !== null ) {
            var overrideLocationLOVList = exports.getOverrideLocationList( overrideLocationList );
            var isLocationLOVVal = overrideLocationLOVList.length > 1;
            let fnd0PrefValues = selectedRow.props.prf1ValuesList.dbValue;
            let fnd0PrefIsArray = selectedRow.props.prf1Array.dbValue;

            if(fnd0PrefIsArray === false){
                fnd0PrefValues = fnd0PrefValues[0];
            }

            var prefAttrs = {
                name: selectedRow.props.prf1Name.dbValue,
                productArea: selectedRow.props.prf1ProductArea.dbValue,
                description: selectedRow.props.prf1Description.dbValue,
                protectionScope: selectedRow.props.prf1Scope.dbValue,
                environment: selectedRow.props.prf1Environment.dbValue,
                valueType: selectedRow.props.prf1Type.dbValue,
                isArray: fnd0PrefIsArray,
                isArrayDisplay: editPrefService.getDisplayValueForBoolean(  fnd0PrefIsArray ),
                locationText: `User (${appCtxSvc.getCtx('userSession.props.user_id.dbValues.0')})`,
                values: _.cloneDeep( fnd0PrefValues ),
                valuesDisplay: _.cloneDeep( fnd0PrefValues ),
                valuesVMType: editPrefService.getVMPropertyType( fnd0PrefIsArray, selectedRow.props.prf1Type.dbValue ),
                overrideLocationList: overrideLocationLOVList,
                isLocationLOV: isLocationLOVVal
            };

            var context = {
                sourcePref: prefAttrs
            };

            if( dialogAction ){
                let options = {
                    view: cmdId,
                    parent: '.aw-layout-workarea',
                    width: 'MEDIUM',
                    height: 'FULL',
                    isCloseVisible: false,
                    subPanelContext: context
                };
                dialogAction.show(options);
            }
        }
    }
};

/**
   * Close the currently open panel and re-create the vmProperty for values field.
   * @param {String} cmdId the id command that we are activating
   * @param {String} location the location of the command
   * @param {Object} vmData the data from the view model
   * @param {Object} ctx context
   *
   */
export const createOverrideSelectionChange = function( cmdId, location, vmData, ctx ) {
    // This is WA to fix the issue when creating a user override and user switch the row selection between multi-valued preferences
    // the panel was showing the values from previous selection. Framework is not updating the values.
    var evtData = vmData.eventData;
    var selectedObj = null;
    var PreferenceValues = null;
    if( evtData && evtData.selectionModel ) {
        var selObjArray = evtData.selectionModel.getSelection();
        if( selObjArray && selObjArray.length > 0 ) {
            selectedObj = selObjArray[ 0 ];
            if( selectedObj ) {
                PreferenceValues = selectedObj.props.prf1ValuesList.dbValue;
                if( selectedObj.props.prf1IsMultiValue === false ) {
                    PreferenceValues = PreferenceValues[0];
                }

                var valuesVMPropAttrs = {
                    displayName: vmData.fnd0PreferenceValues.propertyDisplayName,
                    type: editPrefService.getVMPropertyType( selectedObj.props.prf1Array.dbValue ),
                    dbValue: _.cloneDeep( PreferenceValues ),
                    uiValue: _.cloneDeep( PreferenceValues ),
                    dispValue: _.cloneDeep( PreferenceValues ),
                    isArray: selectedObj.props.prf1Array.dbValue
                };

                var valuesVMProp = modelPropertySvc.createViewModelProperty( valuesVMPropAttrs );
                declUtils.consolidateObjects( vmData.fnd0PreferenceValues, valuesVMProp );
            }
        }
    }
    if( selectedObj !== null ) {
        var isUserOverrideValid = exports.updateUserOverrideCtx( selectedObj );
        if( isUserOverrideValid ) {
            cmdPanelService.activateCommandPanel( cmdId, location );
        }
    }
};

/**
   * Populates the product area listbox and the protection scope listbox for create
   * @param {Object} vmData the data from the view model
   * @param {Object} sourcePref the source preference
   */
export const populateLists = function( vmData ) {
    vmData.productAreaList = prefService.getProductAreaList();
    // build protection scope list
    vmData.protectionScopeList = prefService.getProtectionScopes( vmData.localizedProtectionScopes );
};

/**
  * Updates the viewModelProperty object for values field based on selection of type and array\non-array
  * @param {Object} vmData the data from the view model
  */
export const updateValuesVMProp = function( vmData ) {
    var isArray = vmData.fnd0IsMultiValue.dbValue;
    var valueType = vmData.fnd0ValueType.dbValue;

    var vmPropType = editPrefService.getVMPropertyType( isArray, valueType );
    var propAttrHolder = {
        displayName: vmData.fnd0PreferenceValues.propertyDisplayName,
        type: vmPropType,
        isArray: String( isArray )
    };
    return modelPropertySvc.createViewModelProperty( propAttrHolder );
};

/**
   * like the listbox service helper methods --- cloned from there.
   *
   * @param {String} uiVal display value
   * @param {String} dbVal internal value
   *
   * @return {Object} model object
   */
var _getListObject = function( uiVal, dbVal ) {
    return {
        propDisplayValue: uiVal,
        propInternalValue: dbVal,
        propDisplayDescription: '',
        hasChildren: false,
        children: {},
        sel: false
};
};

/**
   * @param {Array} listValues an array of Override Options
   *
   * @returns {Array} an array of Override Options List with localized names
   */
export const getOverrideLocationList = function( listValues ) {
    var locations = [];

    for( var i = 0; i < listValues.length; i++ ) {
        locations.push( _getListObject( listValues[ i ].displayName, listValues[ i ] ) );
    }
    return locations;
};

_localTextBundle = localeService.getLoadedText( 'preferenceMessages' );

const exports = {
    createPreference,
    getLocationAfterSOACall,
    createUserOverride,
    createOverrideLOVList,
    updateUserOverrideCtx,
    activateCommandPanel,
    activateUserOverridePanel,
    createOverrideSelectionChange,
    populateLists,
    updateValuesVMProp,
    getOverrideLocationList
};
export default exports;


