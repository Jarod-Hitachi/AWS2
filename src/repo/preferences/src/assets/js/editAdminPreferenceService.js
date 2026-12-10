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
 * A service that manages the Info and Edit use case of preference.<br>
 *
 * @module js/editAdminPreferenceService
 */

import prefService from 'js/adminPreferencesService';
import adminPreferenceUserUtil from 'js/adminPreferenceUserUtil';
import soaService from 'soa/kernel/soaService';
import appCtxSvc from 'js/appCtxService';
import editHandlerService from 'js/editHandlerService';
import prefsEHFactory from 'js/adminPreferencesEHFactory';
import dataSourceService from 'js/dataSourceService';
import modelPropertySvc from 'js/modelPropertyService';
import AwPromiseService from 'js/awPromiseService';
import localeService from 'js/localeService';
import _ from 'lodash';
import eventBus from 'js/eventBus';
import assert from 'assert';

const preferenceCtxString = 'tcadmconsole.preferences';

/**
   * Get all attributes of selected preference to show inside Info panel and set edit credential in vmData.
   * @param {Object} selectedRow selected item in row
   * @param {Object} prefCtx the context for the preferences page
   *
   * @return {Object} preference object from adminPreferencesService:_preferenceInstances
   */
export const preferenceInfoReveal = function( selectedRow, prefCtx ) {
    var prefInstance = {
        fnd0PreferenceName: selectedRow.props.prf1Name.dbValue,
        fnd0ProductArea: selectedRow.props.prf1ProductArea.dbValue,
        fnd0ProtectionScope: selectedRow.props.prf1Scope.dbValue,
        fnd0Environment: selectedRow.props.prf1Environment.dbValue,
        fnd0Description: selectedRow.props.prf1Description.dbValue,
        fnd0ValueType: selectedRow.props.prf1Type.dbValue,
        fnd0IsMultiValue: selectedRow.props.prf1Array.dbValue,
        fnd0PreferenceValues: selectedRow.props.prf1ValuesList.dbValue,
        fnd0Location: selectedRow.props.prf1Location.dbValue
    };

    if( !prefInstance.fnd0IsMultiValue && ( prefInstance.fnd0PreferenceValues[0] === null || prefInstance.fnd0PreferenceValues[0] === '' ) ) {
        prefInstance.fnd0PreferenceValues = [];
    }

    var systemAdmin = adminPreferenceUserUtil.isSystemAdmin();
    var groupAdmin = adminPreferenceUserUtil.isGroupAdmin();

    //Determine if the user can edit the preference
    if( systemAdmin ) {
        prefCtx.canUserEdit = true;
    } else if( groupAdmin && ( prefInstance.fnd0Location.startsWith( 'Group' ) || prefInstance.fnd0Location.startsWith( 'Role' ) ) ) {
        prefCtx.canUserEdit = true;
    } else if( prefInstance.fnd0Location.startsWith( 'User' ) ) {
        prefCtx.canUserEdit = true;
    } else {
        prefCtx.canUserEdit = false;
    }

    // Determine if the user can edit the definition
    if( systemAdmin &&  prefInstance.fnd0Location === 'Site' ||  prefInstance.fnd0Location === 'None' ) {
        prefCtx.canUserEditDefinition = true;
    } else {
        prefCtx.canUserEditDefinition = false;
    }
    return {
        response: prefInstance
    };
};

/**
   * Selection change handler for the Info Panel. When info panel is open and user clicks on
   * another preference in table, it will trigger event and update the content inside Info panel.
   * @param {Object} evtData event data for selection change
   * @param {Object} prefCtx context for the preferences page
   *
   * @return {Object} preference object from adminPreferencesService:_preferenceInstances
   */
export const preferenceInfoSelectionChange = function( evtData, prefCtx ) {
    var prefEditHandler = editHandlerService.getEditHandler( 'PREF_EDIT_CONTEXT' );
    if( prefEditHandler !== null ) {
        prefEditHandler.setResetPWA( true );
        editHandlerService.setActiveEditHandlerContext( 'PREF_EDIT_CONTEXT' );
    }
    var selectedPreference;
    if( evtData ) {
        selectedPreference = exports.preferenceInfoReveal( evtData, prefCtx );
    }
    return editHandlerService.leaveConfirmation().then( function() {
        var ctxeditInProgress = appCtxSvc.getCtx( preferenceCtxString );
        const newctxEdit = { ...ctxeditInProgress };
        if( ctxeditInProgress.editInProgress ) {
            newctxEdit.editInProgress = false;
        }
        appCtxSvc.updateCtx( preferenceCtxString, newctxEdit );
        return selectedPreference;
    } );
};

/**
   * Adding edit handler to edit the selected preferences
   *
   * @param {Object} vmData - viewModel for selected row
   * @param {Object} selectedPreference - selected preference in table
   * @param {Object} prefCtx - the context for the preferences page
   *
   */
export const addEditHandler = function( vmData, selectedPreference, prefCtx ) {
    vmData.vmo = vmData.preferenceInfo;
    vmData.data.objects = vmData.vmo;
    vmData.data.objects.props.uid = 'AAAAAAAAAA';
    var clonedPreference = _.cloneDeep( selectedPreference );
    var clonedPrefCtx = _.cloneDeep( prefCtx );
    var dataSource = dataSourceService.createNewDataSource( {
        declViewModel: vmData
    } );

    var startEditFunc = function() {
        var deferred = AwPromiseService.instance.defer();
        deferred.resolve( {} );
        return deferred.promise;
    };

    var saveEditFunc = function() {
        return exports.updatePreference( vmData, clonedPreference, clonedPrefCtx );
    };

    //create Edit Handler
    var editHandler = prefsEHFactory.createEditHandler( dataSource, startEditFunc, saveEditFunc );

    if( editHandler ) {
        editHandlerService.setEditHandler( editHandler, 'PREF_EDIT_CONTEXT' );
        editHandlerService.setActiveEditHandlerContext( 'PREF_EDIT_CONTEXT' );
        editHandler.startEdit();
    }
};

/**
   * Get display value for 'Array' label on Info panel.
   * This is stored as boolean, but it is being shown as 'Yes' or 'No'
   * @param {boolean} value true or false
   *
   * @return {String} display value for multiple value field
   */
export const getDisplayValueForBoolean = function( value ) {
    var localTextBundle = localeService.getLoadedText( 'preferenceInfoMessages' );
    return value === true ? localTextBundle.yes : localTextBundle.no;
};

/**
   * Get display value for 'Environment' label on Info panel.
   * This is stored as boolean, but it is being shown as 'Enabled' or 'Disabled'
   * @param {boolean} value true or false
   *
   * @return {String} display value for environment enabled field
   */
export const getDisplayValueForEnvEnabled = function( value ) {
    var localTextBundle = localeService.getLoadedText( 'preferenceInfoMessages' );
    return value === true ? localTextBundle.enabledEnv : localTextBundle.disabledEnv;
};

/**
   * Get display value for 'value type' label on Info panel.
   * @param {boolean} value value type string
   *
   * @return {String} display value for value type
   */
export const getDisplayValueForType = function( value ) {
    return localeService.getLoadedText( 'preferenceInfoMessages' )[ value ];
};

/**
   * Get display value for 'location' label on Info panel.
   * @param {boolean} value location string
   *
   * @return {String} display value for location
   */
export const getDisplayValueForLocation = function( value ) {
    var idx = value.indexOf( ' (' );
    var loc = value.substring( 0, idx === -1 ? value.length : idx );
    return localeService.getLoadedText( 'preferenceMessages' )[ loc ] + ( idx === -1 ? '' : value.substring( idx, value.length ) );
};

/**
   * Get display value for 'ProtectionScope' label.
   * @param {boolean} value key of Protection Scope messages
   *
   * @return {String} display value for Protection Scope field
   */
export const getDisplayValueForProtectionScope = function( value ) {
    return localeService.getLoadedText( 'preferenceMessages' )[ value ];
};

/**
   * Get is Protection Scope Enable.
   * This is stored as boolean, but it is being shown as 'Enabled' or 'Disabled'
   * @param {boolean} canEditDefinition true or false
   * @param {boolean} isEditable true or false
   * @param {String} protectionScope protection scope
   *
   * @return {boolean} display value for environment enabled field
   */
export const isProtectionScopeEditable = function( canEditDefinition, isEditable, protectionScope ) {
    return canEditDefinition && isEditable && protectionScope !== 'System';
};

/**
   * Get data type for ViewModelProperty.
   * Preference value can be non-array or array of string data type.
   * Correct type, STRING or STRINGARRAY, should be passed to dataParseDefinitions, so that
   * dataMapperService.js from afx framework can convert it to proper ViewModelProperty object.
   *
   * NOTE: Due to bug in datamapper for Date type, we are using text field for DATE type
   * @param {boolean} isArray array or non-array
   * @param {String} valueType date or other type
   *
   * @return {String} type string for dataParseDefinitions
   */
export const getVMPropertyType = function( isArray, valueType ) {
    if( valueType === 'Integer' ) {
        return isArray === true ? 'INTEGERARRAY' : 'INTEGER';
    } else if( valueType === 'Double' ) {
        return isArray === true ? 'DOUBLEARRAY' : 'DOUBLE';
    } else if( valueType === 'Date' ) {
        return isArray === true ? 'DATEARRAY' : 'DATETIME';
    }
    return isArray === true ? 'STRINGARRAY' : 'STRING';
};

export const isPropertyEditable = function( canEditDefinition, editInProgress ) {
    return canEditDefinition && editInProgress;
};

export const updateValuesTypeArray = function(isArray, valueType, values, displayName, dispatch){
    let vmPropType = getVMPropertyType( isArray, valueType );
    let oldValues = getClonedValue(values);
    let newValues;

    // case- Single -> Multiple Values
    if(!_.isArray(oldValues) && isArray ){
        newValues = [oldValues];
    }
    // case- Multiple -> Single Values
    else if(_.isArray(oldValues) && !isArray){
        newValues = oldValues[0];
    }

    var propAttrHolder = {
        name: "fnd0PreferenceValues",
        displayName: displayName,
        type: vmPropType,
        isArray: isArray,
        value: newValues,
        displayValue: newValues,
        isEditable: true
    };
    let newFnd0PreferenceValues = modelPropertySvc.createViewModelProperty( propAttrHolder );
    dispatch( { path: 'data.preferenceInfo.props.fnd0PreferenceValues', value: newFnd0PreferenceValues } );
};

/**
   * Get clone of values.
   *
   * @param {Object} values date or other type
   *
   * @return {Object} copy\clone of values
   */
export const getClonedValue = function( values ) {
    return _.cloneDeep( values );
};

/**
   * This method sets editInProgress to true and triggers the reveal of preference info in edit mode
   * @param {Object} prefCtx - admin console context
   * @param {vmData} vmData - view model data
   */
export const startEditPreference = function( ) {
    var ctxeditInProgress = appCtxSvc.getCtx( preferenceCtxString );
    let newctxEdit = { ...ctxeditInProgress };
    newctxEdit.editInProgress = true;
    appCtxSvc.updateCtx( preferenceCtxString, newctxEdit );
    eventBus.publish( 'Preferences.revealPreferenceInfo' );
};

/**
   * This method triggers the updatePreference event
   */
export const savePreferenceEdits = function() {
    eventBus.publish( 'Preferences.updatePreference' );
};

/**
   * This method sets editInProgress to false and triggers the reveal of preference info in non-edit mode
   * @param {Object} prefCtx - admin console context
   */
export const cancelPreferenceEdits = function() {
    var prefEditHandler = editHandlerService.getEditHandler( 'PREF_EDIT_CONTEXT' );
    if( prefEditHandler !== null ) {
        editHandlerService.cancelEdits();
    }
    var ctxeditInProgress = appCtxSvc.getCtx( preferenceCtxString );
    let newctxEdit = { ...ctxeditInProgress };
    newctxEdit.editInProgress = false;
    appCtxSvc.updateCtx( preferenceCtxString, newctxEdit );
    eventBus.publish( 'Preferences.revealPreferenceInfo' );
};

/**
   * Populate the fields on edit panel.
   *
   * @param  {Object} vmData - viewModel Data
   * @param  {Object} sourcePref - source preference instance
   */
export const populateEditPreferencePanel = function( vmData ) {
    // build the product area list
    var productAreaList = prefService.getProductAreaList();

    // build protection scope list
    var protectionScopeList = prefService.getProtectionScopes( vmData.localizedProtectionScopes );

    return { productAreaList, protectionScopeList };
};

function resetContextAndEditHandler() {
    const ctxeditInProgress = appCtxSvc.getCtx(preferenceCtxString);
    const newctxEdit = { ...ctxeditInProgress };
    newctxEdit.editInProgress = false;
    appCtxSvc.updateCtx(preferenceCtxString, newctxEdit);

    const prefEditHandler = editHandlerService.getEditHandler('PREF_EDIT_CONTEXT');
    if (prefEditHandler !== null) {
        editHandlerService.cancelEdits();
    }
}

async function updateDefinition(selectedPreference, params) {
    const setPreferencesDefinitionInput = {
            preferenceInput: [ {
                definition: {
                    name: params.selectedPrefName,
                    category: params.newProductArea,
                    description: params.description,
                    isEnvEnabled: params.environment,
                    protectionScope: params.protectionScope,
                    type: prefService.convertValueTypeToInt(params.selectedPrefType),
                    isArray: params.newPrefIsArray,
                    isOOTBPreference: false,
                    isDisabled: false
                },
                values: params.prefValues
            } ]
    };

    try {
        const response = await soaService.postUnchecked('Administration-2012-09-PreferenceManagement', 'setPreferencesDefinition', setPreferencesDefinitionInput);
        const err = adminPreferenceUserUtil.handleSOAResponseError(response);

        if( !_.isUndefined( err ) ) {
            return adminPreferenceUserUtil.getRejectionPromise( err );
        }

        if (params.newProductArea !== params.selectedProductArea) {
            selectedPreference.props.prf1ProductArea.dbValue = params.newProductArea;
            selectedPreference.props.prf1ProductArea.uiValue = params.newProductArea;
        }

        resetContextAndEditHandler();
        return adminPreferenceUserUtil.getResolvePromise();
    } catch (err) {
        console.log(err);
        throw err;
    }
}

async function updateInstance(params) {
    const setPreferencesInput = {
        setPreferenceIn: [ {
            location: exports.getLocation(params.selectedLocation),
            preferenceInputs: {
                preferenceName: params.selectedPrefName,
                values: params.prefValues
            }
        } ]
    };

    try {
        const response = await soaService.postUnchecked('Administration-2012-09-PreferenceManagement', 'setPreferencesAtLocations', setPreferencesInput);
        const err = adminPreferenceUserUtil.handleSOAResponseError(response);

        if( !_.isUndefined( err ) ) {
            return adminPreferenceUserUtil.getRejectionPromise( err );
        }

        resetContextAndEditHandler();
        return adminPreferenceUserUtil.getResolvePromise();
    } catch (err) {
        console.log(err);
        throw err;
    }
}

/**
   * Update the definition or location value of selected preference based on selection and user's privilege.
   *
   * @param  {Object} vmData - viewModel Data
   * @param  {Object} selectedPreference - selected preference
   * @param  {Object} prefCtx - admin console context
   *
   * @returns {Promise} - success or failure
   */
export const updatePreference = async function(vmData, selectedPreference, prefCtx) {
    const description = vmData.preferenceInfo.props.fnd0Description.dbValue;
    assert(description !== undefined && description !== '', 'Description cannot be empty.');

    const newProductArea = vmData.preferenceInfo.props.fnd0ProductArea.dbValue;
    const protectionScope = vmData.preferenceInfo.props.fnd0ProtectionScope.dbValue;
    const environment = vmData.preferenceInfo.props.fnd0EditEnvironment.dbValue;
    let prefValues = vmData.preferenceInfo.props.fnd0PreferenceValues.displayValues;
    const selectedPrefName = selectedPreference.props.prf1Name.dbValue;
    const selectedLocation = selectedPreference.props.prf1Location.dbValue;
    const selectedProductArea = selectedPreference.props.prf1ProductArea.dbValue;

    assert(vmData.preferenceInfo.props.fnd0PreferenceName.dbValue === selectedPrefName, 'Name of preference cannot be changed.');
    assert(vmData.preferenceInfo.props.fnd0Location.dbValue === selectedLocation, 'Location of preference instance cannot be changed.');

    const selectedPrefType = selectedPreference.props.prf1Type.dbValue;
    const newPrefIsArray = vmData.preferenceInfo.props.fnd0EditMultiValue.dbValue;

    if (selectedPrefType === 'Date' && prefValues.length > 0) {
        if (newPrefIsArray === false && (prefValues[0] === '' || prefValues[0] === 'NaN-undefined-NaN NaN:NaN')) {
            prefValues = [];
        } else {
            prefValues = prefService.formatDate( prefValues );
        }
    }
    for (var idx = 0; idx < prefValues.length; idx++){
        if(prefValues[idx] === null){
            prefValues[idx] = ""; 
        }
    }

    const params = {
        description: description,
        newProductArea: newProductArea,
        protectionScope: protectionScope,
        environment: environment,
        prefValues: prefValues,
        selectedPrefName: selectedPrefName,
        selectedLocation: selectedLocation,
        selectedProductArea: selectedProductArea,
        selectedPrefType: selectedPrefType,
        newPrefIsArray: newPrefIsArray
    };

    const isEditingDefinition = adminPreferenceUserUtil.convertToBoolean(prefCtx.canUserEditDefinition);

    if (isEditingDefinition) {
        await updateDefinition(selectedPreference, params);
    } else {
        await updateInstance(params);
    }
};

export const getLocation = function( selectedLocation ) {
    var groupUID = appCtxSvc.getCtx( 'groupUID' );
    var userUID = appCtxSvc.getCtx( 'userUID' );
    var roleUID = appCtxSvc.getCtx( 'roleUID' );
    let OrgObject = {};

    if( selectedLocation === 'None' ) {
        var siteLoc = 'Site';
        return { siteLoc };
    }

    if( _.isUndefined( groupUID ) && _.isUndefined( userUID ) && _.isUndefined( roleUID ) ) {
        return { selectedLocation };
    }

    if( selectedLocation.startsWith( 'Group' ) ) {
        OrgObject = {
            type : 'Group',
            uid : groupUID
        };
    } else if( selectedLocation.startsWith( 'Role' ) ) {
        OrgObject = {
            type : 'Role',
            uid : roleUID
        };
    } else if( selectedLocation.startsWith( 'User' ) ) {
        OrgObject = {
            type : 'User',
            uid : userUID
        };
    }

    return { object:OrgObject };
};

const exports = {
    preferenceInfoReveal,
    preferenceInfoSelectionChange,
    addEditHandler,
    getDisplayValueForBoolean,
    getDisplayValueForEnvEnabled,
    getDisplayValueForType,
    getDisplayValueForProtectionScope,
    getDisplayValueForLocation,
    isProtectionScopeEditable,
    getVMPropertyType,
    isPropertyEditable,
    getClonedValue,
    startEditPreference,
    savePreferenceEdits,
    cancelPreferenceEdits,
    populateEditPreferencePanel,
    updatePreference,
    getLocation,
    updateValuesTypeArray
};
export default exports;


