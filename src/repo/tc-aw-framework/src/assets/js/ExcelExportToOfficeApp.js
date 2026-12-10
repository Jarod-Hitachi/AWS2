//@<COPYRIGHT>@
//==================================================
//Copyright 2022.
//Siemens Product Lifecycle Management Software Inc.
//All Rights Reserved.
//==================================================
//@<COPYRIGHT>@

/*global
 */

/**
 * Module for the Export to Office panel
 *
 * @module js/ExcelExportToOfficeApp
 */

import appCtxService from 'js/appCtxService';
import _ from 'lodash';
import openInVisProductContextInfoProvider from 'js/openInVisualizationProductContextInfoProvider';
import eventBus from 'js/eventBus';
import uwPropertySvc from 'js/uwPropertyService';
import listBoxService from 'js/listBoxService';
import adapterSvc from 'js/adapterService';
import soaSvc from 'soa/kernel/soaService';

var allColumns = {};
var selectedColumns = {};


/**
  * Get the selected Spec template name
  * @param {Object} data - The panel's view model object
  * @return {String} The Spec template name
  */
export let getTemplateNameForExport = function( data ) {
    var template = '';
    if ( data.excelTemplates.dbValue !== data.i18n.customPropertyTitle ) {
        template = data.excelTemplates.dbValue;
    }
    return template;
};

export let getInputObjects = function( subPanelContext  ) {
    if( subPanelContext.selectionData && subPanelContext.selectionData.selected && subPanelContext.selectionData.selected.length > 0 && subPanelContext.selectedParemeters ) {
        return adapterSvc.getAdaptedObjectsSync( subPanelContext.selectionData.selected );
    } else if( subPanelContext && subPanelContext.selected && _.isArray( subPanelContext.selected ) ) {
        return subPanelContext.selected;
    } else if ( subPanelContext && subPanelContext.selected && !_.isArray( subPanelContext.selected ) ) {
        return [ subPanelContext.selected ];
    }

    var inputObjects = _.get( appCtxService, 'ctx.panelContext', undefined );
    if ( !inputObjects || !_.isArray( inputObjects ) ) {
        inputObjects = _.get( appCtxService, 'ctx.mselected', undefined );
    }

    return inputObjects;
};

/**
  * Get target objects to Export
  * @return {Any} Array of target objects to export
  */
export let getTargetObjectsToExportForExcel = function() {
    var aceProductContext = [];
    var aceActiveContext = appCtxService.getCtx( 'aceActiveContext' );
    if ( aceActiveContext ) {
        aceProductContext.push( aceActiveContext.context.productContextInfo );
    }
    return aceProductContext;
};
/**
  * Get the export options
  *
  * @param {Object} data - The panel's view model object
  * @return {Any} Array of export options
  */
export let getExportOptionValueForExcel = function( data ) {
    var exportOptions = [];
    if ( data.runInBackgroundExcelExport.dbValue ) {
        exportOptions.push( {
            option: 'RunInBackground',
            optionvalue: 'RunInBackground'
        } );
    }
    exportOptions.push( {
        option: 'docStructure',
        optionvalue: data.docStructure.dbValue.toString()
    },
    {
        option: 'idHyperlink',
        optionvalue: data.idHyperlink.dbValue.toString()
    },
    {
        option: 'outlineNumbers',
        optionvalue: data.outlineNumbers.dbValue.toString()
    }
    );
    if ( data.subPanelContext?.parametersTable?.usage ) {
        exportOptions.push( {
            option: 'usage',
            optionvalue: data.subPanelContext.parametersTable.usage
        } );
    }

    //check for extra custom export options added by consumers.
    var extraExportOptions = appCtxService.getCtx( 'extraExportOptions' );
    if( extraExportOptions && extraExportOptions.length > 0 ) {
        for( var i = 0; i < extraExportOptions.length; i++ ) {
            exportOptions.push( {
                option: extraExportOptions[ i ].option,
                optionvalue: extraExportOptions[ i ].optionvalue
            } );
        }
        appCtxService.unRegisterCtx( 'extraExportOptions' );
    }

    return exportOptions;
};

/**
 * Method returns applicationFormat as 'ConfiguratorExport' for configContext ( models, features, constraints and variants tabs)
 * For remaining cases it will return applicationFormat as 'RoundTripMSExcel'
 * */
export let getApplicationFormat = function( props ) {
    if ( [ 'tc_xrt_Models', 'tc_xrt_Features', 'tc_xrt_Constraints', 'tc_xrt_Variants' ].includes( props ) ) {
        return 'ConfiguratorExport';
    }
    return 'RoundTripMSExcel';
};

/**
 * Updates export properties based on the provided data.
 * @param {Object} data - The data containing arranged columns information.
 * @returns {Object} An object containing updated export properties.
 */
export let updateExportProperties = function( data ) {
    let exportProperties = null;
    let isUpdated = false;
    let saveAsNewArrangement = false;
    let isOrgConfigDefaultAndNewArrangementCreated = false;
    let isOrgConfigDefaultAndExistingArrangementUpdated = false;

    // // Check if data and arrangeData exist
    if( data && data.arrangeData && data.arrangeData.columnDefs && data.arrangeData.columnDefs.length > 0 ) {
        let arrangeData = data.arrangeData;
        exportProperties = arrangeData.columnDefs;
        if ( arrangeData.columnConfigId ) {
            isUpdated = arrangeData.dirty  && !data.newColumnconfig.dbValue && arrangeData.isArrangeAndSave;
            saveAsNewArrangement = data.newColumnconfig.dbValue && arrangeData.originalColumnConfig.columnConfigName !== 'Default';
            isOrgConfigDefaultAndNewArrangementCreated = data.newColumnconfig.dbValue && arrangeData.originalColumnConfig.columnConfigName === 'Default';
            isOrgConfigDefaultAndExistingArrangementUpdated =  isUpdated && arrangeData.originalColumnConfig.columnConfigName === 'Default';
        }
    }

    return {
        selectedColumns: exportProperties,
        existingColumnUpdated: isUpdated,
        isSaveAsNewArrangementClicked:saveAsNewArrangement,
        isOrgConfigDefaultAndNewArrangementCreated:isOrgConfigDefaultAndNewArrangementCreated,
        isOrgConfigDefaultAndExistingArrangementUpdated:isOrgConfigDefaultAndExistingArrangementUpdated
    };
};


/* return selected properties
  * @param {Object} data - The view model data
  */
export let getSelectedProperties = function( data ) {
    var properties = [];
    if ( data.excelTemplates.dbValue === data.i18n.customPropertyTitle ) {
        let selctedcolumns = getUniqueColumnObjects( data.selectedColumns, 'propertyName' );
        _.forEach( selctedcolumns, function( column ) {
            let propertyName = column.propertyName;
            if( propertyName && !propertyName.includes( ':' ) ) {
                let typeName = column.typeName;
                if( !typeName ) {
                    typeName = column.associatedTypeName;
                }
                propertyName = column.propertyName + ':' + typeName;
            }
            properties.push( propertyName );
        } );
    }
    return properties;
};

/**
  * Prepare column list
  *
  * @param {Object} data - The panel's view model object
  */
export let prepareColumnList = function( data, sharedData, searchState ) {
    const sharedDataValue = { ...sharedData.value };
    var searchResInfo;
    if( appCtxService.ctx.reqSummaryTable ) {
        searchResInfo = appCtxService.ctx.reqSummaryTable;
    } else if( !appCtxService.ctx.reqSummaryTable && searchState && searchState.searchResponseInfo && searchState.searchResponseInfo.columnConfig.columns &&
     searchState.searchResponseInfo.columnConfig.columns.length > 0 ) {
        searchResInfo = searchState.searchResponseInfo;
    }

    if( searchResInfo === undefined ) {
        searchResInfo =  appCtxService.ctx.reqSummaryTable ? appCtxService.ctx.reqSummaryTable : appCtxService.ctx.searchResponseInfo;
    }
    if ( searchResInfo ) {
        var columns = undefined;
        if( searchResInfo.columns ) {
            columns = searchResInfo.columns;
        }else if( searchResInfo.columnConfig && searchResInfo.columnConfig.columns ) {
            columns = searchResInfo.columnConfig.columns;
        }

        if ( columns && columns.length ) {
            data.isExportColumnEmpty.dbValue = false;
        }
        if ( appCtxService.ctx.reqSummaryTable && columns ) {
            var finalColumns = [];
            for( var i = 0; i < columns.length; i++ ) {
                var propName = columns[i].propertyName;
                var typeName = columns[i].typeName;
                if( ( columns[i].typeName === 'Arm0SummaryTableProxy' || columns[i].associatedTypeName === 'Arm0SummaryTableProxy' ) && propName && propName.indexOf( 'REF' ) !== -1 ) {
                    var type = propName.substring( propName.indexOf( ',' ) + 1, propName.indexOf( ')' ) );
                    var property = propName.substring( propName.indexOf( '.' ) + 1 );
                    columns[i].typeName = type;
                    columns[i].propertyName = property;
                    if( type.indexOf( 'Awb0Element' ) !== -1 || type.indexOf( 'Awb0ConditionalElement' ) !== -1 ) {
                        finalColumns.push( columns[i] );
                    }
                } else if( typeName && typeName !== undefined && ( typeName.indexOf( 'Awb0Element' ) !== -1 || typeName.indexOf( 'Awb0ConditionalElement' ) !== -1 ) ) {
                    finalColumns.push( columns[i] );
                }
            }
            columns = finalColumns;
        }
        if ( columns ) {
            columns = columns.filter( column => !column.clientColumn );
            const uniqueColumns = Array.from( new Set( columns.map( a => a.propertyName ) ) )
                .map( propertyName => {
                    return columns.find( a => a.propertyName === propertyName );
                } );
            _.forEach( uniqueColumns, function( column ) {
                if( !_checkIfDCPProperty( column.propertyName ) ) {  // DCP not supported to export
                    var displayedLogicalProp = _createViewModelObjectForProperty( column );
                    sharedDataValue.exportColumns.dbValue.push( displayedLogicalProp );
                }
            } );
            allColumns = _.clone( sharedDataValue.exportColumns.dbValue, true );
            selectedColumns = sharedDataValue.exportColumns.dbValue;
        }
    }
    sharedData.update( sharedDataValue );

    return {
        isExportColumnEmpty: data.isExportColumnEmpty
    };
};
/**
  * Create view model property for the property info
  *
  * @param {Object} propInfo - Property info
  * @returns {Object} viewModelObject - view model object for the given property info
  */
var _createViewModelObjectForProperty = function( propInfo ) {
    var dispPropName = propInfo.displayName;
    var propName = propInfo.propertyName + ':' + propInfo.typeName;
    var viewProp = uwPropertySvc.createViewModelProperty( propName, dispPropName, 'BOOLEAN', [],
        [] );
    uwPropertySvc.setIsRequired( viewProp, true );
    uwPropertySvc.setIsArray( viewProp, false );
    uwPropertySvc.setIsEditable( viewProp, true );
    uwPropertySvc.setIsNull( viewProp, false );
    uwPropertySvc.setPropertyLabelDisplay( viewProp, 'PROPERTY_LABEL_AT_RIGHT' );
    uwPropertySvc.setValue( viewProp, true );
    return viewProp;
};
/**
 * checks if the property name is of type DCP ( Dynamic Compound Property )
 * @function checkIfDCPProperty
 * @param {String} propertyName - name of the property
 * @returns {Boolean} - returns whether the property is a dynamic compound property or not.
 */
var _checkIfDCPProperty = function( propertyName ) {
    if( propertyName && propertyName.indexOf( '.' ) !== -1 &&
         propertyName.indexOf( '(' ) !== -1 &&
         ( propertyName.indexOf( 'GRM' ) !== -1 ||
             propertyName.indexOf( 'GRMS2P' ) !== -1 ||
             propertyName.indexOf( 'REF' ) !== -1 ||
             propertyName.indexOf( 'REFBY' ) !== -1 ||
             propertyName.indexOf( 'GRMREL' ) !== -1 ||
             propertyName.indexOf( 'GRMS2PREL' ) !== -1 )
    ) {
        return true;
    }
    return false;
};

/**
  * Update specTemplates, excelTemplatesList activity list
  *
  * @param {Object} response SOA response
  * @param {Object} data The panel's view model object
  * @param {Object} ctx AppCtx
  * @returns {Object} return data
  */
const processExportTemplatesResponse = function( response, data, ctx ) {
    const specTemplatesListIn = _.get( response, 'outTmplNames.SpecTemplate' );
    const excelTemplatesListIn = _.get( response, 'outTmplNames.ExcelTemplate' );

    let specTemplatesList = [];
    let excelTemplatesList = [];
    if ( specTemplatesListIn && specTemplatesListIn.length > 0 ) {
        specTemplatesList = listBoxService.createListModelObjectsFromStrings( specTemplatesListIn );
        data.specTemplates.dbValue = specTemplatesList[0].propInternalValue;
    }
    if( ctx && ctx.excelTemplateForExport ) {
        let defaultTemplate = ctx.excelTemplateForExport.parameterTemplate;
        let allExcelTemplatesList = listBoxService.createListModelObjectsFromStrings( excelTemplatesListIn );
        let exportToExcelTemplate;
        for ( const template in allExcelTemplatesList ) {
            if ( allExcelTemplatesList[template].propInternalValue === defaultTemplate ) {
                exportToExcelTemplate = allExcelTemplatesList[template];
                allExcelTemplatesList.splice( template, 1 );
            }
        }
        if( exportToExcelTemplate ) {
            allExcelTemplatesList.unshift( exportToExcelTemplate );
        }
        excelTemplatesList = allExcelTemplatesList;
    } else if ( excelTemplatesListIn && excelTemplatesListIn.length > 0 ) {
        // Appending the custom property to the existing template list
        let customProperty = data.i18n.customPropertyTitle;
        excelTemplatesListIn.push( customProperty );
        if ( ctx.preferences && ctx.preferences.AWC_REQ_default_excel_template_for_export ) {
            let allExcelTemplatesList = listBoxService.createListModelObjectsFromStrings( excelTemplatesListIn );
            let exportToExcelTemplate;
            for ( const template in allExcelTemplatesList ) {
                if ( allExcelTemplatesList[template].propInternalValue === customProperty ) {
                    exportToExcelTemplate = allExcelTemplatesList[template];
                    allExcelTemplatesList.splice( template, 1 );
                }
            }
            if( exportToExcelTemplate ) {
                allExcelTemplatesList.unshift( exportToExcelTemplate );
            }
            excelTemplatesList = allExcelTemplatesList;
        } else {
            excelTemplatesList = listBoxService.createListModelObjectsFromStrings( excelTemplatesListIn );
        }
    }

    return  {
        specTemplatesList: specTemplatesList,
        excelTemplatesList : excelTemplatesList
    };
};

/**
 * Sets the Excel template as the REQ default template.
 * @param {Object} data - Data object containing the Excel templates.
 * @param {Object} ctx - AppCtx which containing user preferences.
 * @returns {Object} Updated Excel template.
 */
export let setExcelTemplateAsReqDefault = function( data, ctx ) {
    let selectedExcelTemplate = data.excelTemplates;
    if( ctx.preferences && ctx.preferences.AWC_REQ_default_excel_template_for_export ) {
        let defaulteTemplateName = ctx.preferences.AWC_REQ_default_excel_template_for_export[0];
        data.subPanelContext.excelTemplatesList.forEach( template => {
            if ( template.propInternalValue === defaulteTemplateName ) {
                selectedExcelTemplate.dbValue = defaulteTemplateName;
                selectedExcelTemplate.uiValue = defaulteTemplateName;
            }
        } );
    }
    return { excelTemplates:selectedExcelTemplate };
};

/**
  * Given an array of Strings to be represented in listbox, this function returns an array of ListModel objects for
  * consumption by the listbox widget.
  *
  * @param {ObjectArray} strings - The Strings array
  * @return {ObjectArray} - Array of ListModel objects.
  */
export let createListModelObjectsFromStrings = function( strings ) {
    var listModels = [];
    for ( var i in strings ) {
        if ( i ) {
            var listModel = _getEmptyListModel();
            var splits = strings[i].split( ',' );

            listModel.propDisplayValue = splits[0];
            listModel.propInternalValue = splits[1];
            listModels.push( listModel );
        }
    }
    return listModels;
};
/**
  * Return an empty ListModel object.
  *
  * @return {Object} - Empty ListModel object.
  */
var _getEmptyListModel = function() {
    return {
        propDisplayValue: '',
        propInternalValue: '',
        propDisplayDescription: '',
        hasChildren: false,
        children: {},
        sel: false
    };
};

/**
 * Retrieves the client scope URI based on the current context.
 * Filters out non DCP properties properties and registers the configuration.
 * Returns the appropriate URI from the context.
 *
 * @return The client scope URI.
 */
export let getClientScopeUri = function() {
    let searchContentInfoColumnConfig = getColumnConfig();
    let clientScopeUri = null;
    if( searchContentInfoColumnConfig ) {
        let pSelected = appCtxService.ctx.pselected.type;
        if( pSelected === 'Fnd0HomeFolder' || pSelected === 'Awp0Folders' ) {
            searchContentInfoColumnConfig.name = 'objNavTree';
        } else{
            searchContentInfoColumnConfig.name = 'occTreeTable';
        }
        for( let i = 0; i <  searchContentInfoColumnConfig.columns.length; ++i ) {
            let column =  searchContentInfoColumnConfig.columns[ i ];
            if( !column.name || !column.field ) {
                searchContentInfoColumnConfig.columns[ i ].field = column.propertyName;
            }
        }
        searchContentInfoColumnConfig.useStaticFirstCol = true;
        searchContentInfoColumnConfig.showFirstColumn = true;
        searchContentInfoColumnConfig.operationType = searchContentInfoColumnConfig.operationType.toLowerCase();
        appCtxService.registerCtx( 'ArrangeClientScopeUI', searchContentInfoColumnConfig );
        clientScopeUri = appCtxService.ctx.ArrangeClientScopeUI.objectSetUri;
    }
    if( !clientScopeUri || clientScopeUri && clientScopeUri.trim().length === 0 ) {
        clientScopeUri = appCtxService.ctx.sublocation.clientScopeURI;
    }
    return clientScopeUri;
};

/**
 * Retrieves the arrangement of primary work area columns and update in the "ArrangeClientScopeUI" contex.
 * @param {Object} data - The data object containing column configurations.
 * @returns {void}
 */
export let updateArrangeClientScopeUICtx = async function( data ) {
    let searchContentInfoColumnConfig = getColumnConfig();
    let primaryWorkAreaColumnConfig = getCurrentPrimaryWorkAreaColumnConfig( data.arrangeData.savedColumnConfigs );
    let typesForArrange = searchContentInfoColumnConfig && searchContentInfoColumnConfig.typesForArrange ? searchContentInfoColumnConfig.typesForArrange : null;
    // Update the columns according to the primary work area view If excel opened in ACE.
    if( searchContentInfoColumnConfig && searchContentInfoColumnConfig.name === 'occTreeTable' ) {
        if( primaryWorkAreaColumnConfig && primaryWorkAreaColumnConfig.columnConfigName === 'Default' ) {
            let loadedColumnConfig = await invokeGetOrResetUIColumnConfigsSoa( primaryWorkAreaColumnConfig, typesForArrange );
            updateColumnConfigWithLoadedColumns( loadedColumnConfig.columnConfig, searchContentInfoColumnConfig );
        } else {
            let columnConfigId = searchContentInfoColumnConfig.columnConfigId;
            let loadedPwaColumnConfigInfo = await getCurrentPWAColumnConfigFromSOA( primaryWorkAreaColumnConfig.columnConfigUid, columnConfigId, typesForArrange );
            updateColumnConfigWithLoadedColumns( loadedPwaColumnConfigInfo.columnConfig, searchContentInfoColumnConfig );
        }
    }
    return {
        primaryWorkAreaColumnConfigType: typesForArrange
    };
};


/**
 * Loads named column configuration from the SOA service.
 * @param {string} primaryWorkAreaColumnConfigUid - The UID of the primary work area column configuration.
 * @param {string} columnConfigId - The ID of the column configuration.
 * @param {Array<string>} typesForArrange - An array of types used for arranging columns.
 * @returns {Promise<object>} A Promise that resolves to an object containing the loaded column configuration info.
 */
function getCurrentPWAColumnConfigFromSOA( primaryWorkAreaColumnConfigUid, columnConfigId, typesForArrange ) {
    let inputData = {
        namedColumnConfigInput: {
            clientName: 'AWClient',
            clientScopeUri:  getUri(),
            columnConfigId: columnConfigId,
            columnsToExclude: []
        },
        namedColumnConfigCriteria: {
            operationType: 'union',
            typesForArrange: getTypesForArrangeAsString( typesForArrange ),
            columnConfigUid: primaryWorkAreaColumnConfigUid
        }
    };
    return soaSvc.postUnchecked( 'Internal-AWS2-2020-05-UiConfig', 'getNamedColumnConfigs', inputData ).then( function( response ) {
        if( response.namedColumnConfigsJSON ) {
            let loadedColumnConfiginfo = JSON.parse( response.namedColumnConfigsJSON );
            if( loadedColumnConfiginfo && loadedColumnConfiginfo.columnConfig && loadedColumnConfiginfo.columnConfig.columns && loadedColumnConfiginfo.columnConfig.columns.length > 0 ) {
                return {
                    columnConfig : loadedColumnConfiginfo.columnConfig
                };
            }
        }
        return null;
    } );
}

/**
 * Converts an array of types for arranging columns into a comma-separated string.
 * If the input array is empty or not an array, returns an empty string.
 * @param {Array<string>} typesForArrange - An array of types for arranging columns.
 * @returns {string} A comma-separated string of types for arranging columns.
 */
function getTypesForArrangeAsString( typesForArrange ) {
    return typesForArrange.join( ',' ) + ',';
}


/**
 * Updates the column configuration with loaded columns.
 * @param {Object} newcolumnConfig - The newly loaded column configuration.
 * @param {Object} searchContentInfoColumnConfig - The column configuration for search content info.
 */
function updateColumnConfigWithLoadedColumns( newcolumnConfig, searchContentInfoColumnConfig ) {
    if( newcolumnConfig && newcolumnConfig.columns && newcolumnConfig.columns.length > 0 ) {
        newcolumnConfig.columns.forEach( column => {
            if ( !column.name || !column.field ) {
                column.field = column.propertyName;
            }
        } );
        searchContentInfoColumnConfig.columns = newcolumnConfig.columns;
        appCtxService.updateCtx( 'ArrangeClientScopeUI', searchContentInfoColumnConfig );
    }
}


/**
 * Retrieves the column configuration UID from the application context service.
 * @returns {string|undefined} The column configuration UID if available, otherwise null.
 */
export let getColumnConfigUid = function() {
    let arrangeClientScopeUI = appCtxService.getCtx( 'ArrangeClientScopeUI' );
    if( arrangeClientScopeUI && arrangeClientScopeUI.columnConfigId ) {
        return arrangeClientScopeUI.columnConfigId;
    }
    return null;
};

/**
 * Sets the save as new arrangement checkbox to true based on the provided data.
 * @param {Object} data - The data object containing information about the arrangement.
 * @returns {Object} An object containing the updated new column configuration.
 */
let setNewArrangementCheckBoxTrue = function( data ) {
    let arrangeData = data.arrangeData;
    let isNewColumnConfig = data.newColumnConfig.dbValue;
    if( isNonModifiableOrSameAsPWAColumnConfig( arrangeData ) ) {
        isNewColumnConfig = isColumnArrangementDirty( arrangeData );
    }
    return isNewColumnConfig;
};

/**
 * Checks if the column configuration is non-modifiable or loaded column same as prrimary column config.
 * @param {Object} arrangeData - The arrangement data containing column configuration information.
 * @returns {boolean} Returns true if the column configuration is non-modifiable or loaded column same as prrimary column config , otherwise false.
 */
function isNonModifiableOrSameAsPWAColumnConfig( arrangeData ) {
    return (
        arrangeData && ( arrangeData.originalColumnConfig && arrangeData.originalColumnConfig.columnConfigUid === arrangeData.loadedColumnConfigUid ||
        arrangeData.loadedColumnConfig && arrangeData.loadedColumnConfig.isAdmin )
    );
}

/**
 * Checks if the column arrangement is dirty based on the arrangement properties length and position change.
 * @param {Object} arrangeData - The arrangement data containing column configuration information.
 * @returns {boolean} Returns true if the column arrangement is dirty, otherwise false.
 */
function isColumnArrangementDirty( arrangeData ) {
    let isDirty = false;
    if( arrangeData.orgColumnDefs.length !== arrangeData.columnDefs.length ) {
        isDirty = true;
    } else{
        for( let i = 0; i < arrangeData.orgColumnDefs.length; ++i ) {
            if( arrangeData.orgColumnDefs[ i ].uid !== arrangeData.columnDefs[ i ].uid ||
                arrangeData.orgColumnDefs[ i ].dbValue !== arrangeData.columnDefs[ i ].dbValue ) {
                isDirty = true;
                break;
            }
        }
    }
    return isDirty;
}

/**
 * Reset to the default column arrangement and Sets the primary work area column configuration to its original state.
 * @param {Object} data - The data object containing information about the current arrangement.
 * @param {boolean} isDefaultSelectedFromList - Indicates whether the default arrangement was selected from the saved colum configuration list.
 * *
 **/
export let setDefaultColumnArrangement = function( data, isDefaultSelectedFromList ) {
    invokeGetOrResetUIColumnConfigsSoa( data.arrangeData.savedColumnConfigs[0], data.primaryWorkAreaColumnConfigType )
        .then( function( loadedColumnConfig ) {
            let originalColumnConfigIsDefault = data.arrangeData.originalColumnConfig.columnConfigName !== 'Default';
            if( isDefaultSelectedFromList ) {
                eventBus.publish( 'hideViewColumnConfigurationsPopup' );
            }
            eventBus.publish( 'arrangePanel.columnConfigLoadRedirect', loadedColumnConfig );
            if( originalColumnConfigIsDefault ) {
                //Sets the primary work area column configuration to its original state.
                eventBus.publish( 'setOriginalColumnConfig' );
            }
        } );
};


/**
 * Generates a soa input for get or reset column configurations for export.
 * @param {string} primaryWorkAreaColumnConfigType - The type of primary work area column configuration.
 * @returns {Object[]} An array containing the input configuration for get or reset column configuration.
 */
export let getOrResetColumnConfigExportInput = function( primaryWorkAreaColumnConfigType ) {
    let columnConfigArrangeObjTypes = [];
    if( primaryWorkAreaColumnConfigType ) {
        columnConfigArrangeObjTypes = primaryWorkAreaColumnConfigType;
    }
    return [ {
        scope: 'LoginUser',
        scopeName: '',
        hostingClientName: '',
        clientName: 'AWClient',
        resetColumnConfig: true,
        columnConfigQueryInfos: [ {
            clientScopeURI: getUri(),
            operationType: 'union',
            typeNames: columnConfigArrangeObjTypes,
            columnsToExclude: []
        } ],
        businessObjects: []
    } ];
};

/**
 * Retrieves the URI for column configuration from the application context service.
 * @returns {string} The URI for column configuration.
 */
function getUri() {
    return appCtxService.ctx.ArrangeClientScopeUI && appCtxService.ctx.ArrangeClientScopeUI.objectSetUri || appCtxService.ctx.sublocation.clientScopeURI;
}

/**
 * Filters out non-DCP properties from the provided columns.
 * @param {Object} data - The data object containing arrange data and column configurations.
 * @returns {Object} The filtered data object containing only DCP columns.
 */
export let filterNonDcpProperties = function( data ) {
    let availableColumns = data.availableColumns;
    let arrangeData = data.arrangeData;
    let updatedArrangedData = _.cloneDeep( arrangeData );
    if( arrangeData ) {
        arrangeData.dirty = false;
        // Filter Unique and non dcp properties
        let displayableColumns = filterUniqueAndNonDCPProperties( arrangeData.columnDefs, 'propertyName' );
        let filteredColumnDefs = filterUniqueAndNonDCPProperties( arrangeData.filteredColumnDefs, 'propertyName' );
        let availableColumnDefs = filterUniqueAndNonDCPProperties( arrangeData.availableColumnDefs, 'propertyName' );
        let filteredAvailableColumns = filterUniqueAndNonDCPProperties( arrangeData.filteredAvailableColumnDefs, 'propertyName' );
        availableColumns = filterUniqueAndNonDCPProperties( data.availableColumns, 'propertyName' );

        // Filters the unique available columns by removing those that are already present in the displayable columns.
        filteredAvailableColumns = filterUniqueAvailableColumns( displayableColumns, filteredAvailableColumns );
        availableColumnDefs = filterUniqueAvailableColumns( displayableColumns, availableColumnDefs );
        availableColumns =  filterUniqueAvailableColumns( displayableColumns, availableColumns );

        if( arrangeData.orgColumnDefs.length !== displayableColumns.length && isNonModifiableOrSameAsPWAColumnConfig( arrangeData ) ) {
            data.newColumnConfig.dbValue = true;
        }

        if( arrangeData.name  === 'occTreeTable' ) {
            updatedArrangedData.orgColumnDefs = handleDuplicateColumnProperties( updatedArrangedData.orgColumnDefs, displayableColumns );
            updatedArrangedData.columnDefs = updatedArrangedData.orgColumnDefs;
        } else{
            updatedArrangedData = arrangeData;
        }

        // Update data provider column configurations
        data.dataProviders.dataProviderColumnConfigs.update( filteredColumnDefs, filteredColumnDefs.length );
        data.dataProviders.dataProviderAvailableColumnConfigs.update( filteredAvailableColumns, filteredAvailableColumns.length );

        arrangeData.columnDefs = displayableColumns;
        arrangeData.filteredColumnDefs = filteredColumnDefs;
        arrangeData.availableColumnDefs = availableColumnDefs;
        arrangeData.filteredAvailableColumnDefs = filteredAvailableColumns;
    }
    let output = {};
    output.arrangeData = arrangeData;
    output.dataProviderColumnConfigs = data.dataProviders.dataProviderColumnConfigs;
    output.dataProviderAvailableColumnConfigs = data.dataProviders.dataProviderAvailableColumnConfigs;
    output.availableColumns = availableColumns;
    output.newColumnConfig = data.newColumnConfig;
    output.updatedArrangedData = updatedArrangedData;
    return output;
};

/**
 * Filters the unique available columns by removing those that are already present in the displayable columns.
 * 
 * @param {Array} currentDisplayableColumns - The array of displayable columns.
 * @param {Array} currentAvailableColumns - The array of available columns to filter.
 * @returns {Array} - An array containing the unique available columns.
 */
function filterUniqueAvailableColumns( currentDisplayableColumns, currentAvailableColumns ) {
    // Filter out the columns from currentAvailableColumns that are not present in currentDisplayableColumns
    return currentAvailableColumns.filter( availableColumn =>
        !currentDisplayableColumns.some( displayableColumn =>
            displayableColumn.propertyName === availableColumn.propertyName
        )
    );
}

/**
 * Updates the arranged column data based on the provided data object.
 * 
 * @param {Object} data - The data object containing the arrangeData and updatedArrangedData properties.
 * @returns {Object} - An object containing the updated arranged data.
 */
export let updateArrangeColumnData = function( data ) {
    let arrangeData = data.arrangeData;
    let updatedArrangedData = data.updatedArrangedData ? data.updatedArrangedData : _.cloneDeep( arrangeData );
    if( arrangeData.name  === 'occTreeTable' ) {
        updatedArrangedData.orgColumnDefs = updateOrgColumnDefs( updatedArrangedData.orgColumnDefs, arrangeData.columnDefs );
        updatedArrangedData.columnDefs = updatedArrangedData.orgColumnDefs;
    } else{
        updatedArrangedData = arrangeData;
    }
    data.newColumnConfig.dbValue = setNewArrangementCheckBoxTrue( data );
    return {
        updatedArrangedData: updatedArrangedData,
        newColumnConfig: data.newColumnConfig
    };
};

/**
 * Update the state of the "Save As New Arrangement" checkbox based on the provided value.
 * Disables the checkbox if it's a "Save As New" configuration; otherwise, enables it.
 * @param {boolean} isSaveAsNewColumnConfig - Indicates whether "Save As New Arrangement" required.
 */
export let updateNewArrangementCheckboxEditability = function( isSaveAsNewColumnConfig ) {
    let saveAsNewArrangementCheckbox = document.querySelector( '.export-arrangement-checkbox input[name="newColumnConfig"]' );
    if( saveAsNewArrangementCheckbox ) {
        if( isSaveAsNewColumnConfig ) {
            saveAsNewArrangementCheckbox.disabled = true;
        } else if ( saveAsNewArrangementCheckbox.disabled ) {
            saveAsNewArrangementCheckbox.disabled = false;
        }
    }
};

/**
 * Filters an array of objects to ensure uniqueness based on a specified property,
 * then removes non-DCP (Data Control Panel?) properties.
 * 
 * @param {Array} objects The array of objects to filter.
 * @param {string} uniqueProperty The name of the property used to ensure uniqueness.
 * @returns {Array} The filtered array containing unique and non-DCP properties.
 */
function filterUniqueAndNonDCPProperties( objects, uniqueProperty ) {
    // Collect unique objects based on the specified property
    const uniqueObjects = getUniqueColumnObjects( objects, uniqueProperty );

    // Filter out non-DCP properties
    return filterNonDCPPropsFromProvidedColumns( uniqueObjects );
}

/**
 * Updates the orgColumnDefs based on the provided columnDefs.
 * If a column in columnDefs matches a column in orgColumnDefs by propertyName, the properties are updated.
 * If a column in columnDefs does not exist in orgColumnDefs, it is appended to orgColumnDefs.
 * Any columns in orgColumnDefs that are missing in columnDefs have their hiddenFlag set to true.
 * 
 * @param {Object[]} orgColumnDefs - The original column definitions.
 * @param {Object[]} columnDefs - The updated column definitions to be merged with orgColumnDefs.
 * @returns {Object[]} - The updated orgColumnDefs.
 */
function updateOrgColumnDefs( orgColumnDefs, columnDefs ) {
    columnDefs.forEach( column => {
        const index = orgColumnDefs.findIndex( col => col.propertyName === column.propertyName );
        if ( index !== -1 ) {
            // Column found in orgColumnDefs, update properties
            orgColumnDefs[index] = { ...orgColumnDefs[index], ...column };
        } else {
            orgColumnDefs.push( column );
        }
    } );

    orgColumnDefs.forEach( column => {
        const index = columnDefs.findIndex( col => col.propertyName === column.propertyName );
        if ( index === -1 ) {
            // Column not found in columnDefs, set hiddenFlag to true
            setColumnPropertiesAsHidden( column );
        }
    } );

    return orgColumnDefs;
}

/**
 * Handles duplicate column properties in orgColumnDefs compared to columnDefs.
 * Uncommon columns in orgColumnDefs are disabled, and duplicate columns are disabled.
 * 
 * @param {Object[]} orgColumnDefs - The original column definitions.
 * @param {Object[]} columnDefs - The updated column definitions to compare against orgColumnDefs.
 * @returns {Object[]} - The updated orgColumnDefs with duplicate and uncommon columns disabled.
 */
function handleDuplicateColumnProperties( orgColumnDefs, columnDefs ) {
    const uniqueColumns = orgColumnDefs.filter( column => !columnDefs.some( col => col.propertyName === column.propertyName ) );

    uniqueColumns.forEach( column => {
        setColumnPropertiesAsHidden( column );
    } );

    for ( let i = 0; i < orgColumnDefs.length; i++ ) {
        let column = orgColumnDefs[i];
        for ( let j = i + 1; j < orgColumnDefs.length; j++ ) {
            const nextColumn = orgColumnDefs[j];
            if ( nextColumn.propertyName === column.propertyName ) {
                setColumnPropertiesAsHidden( column );
            }
        }
    }
    return orgColumnDefs;
}

/**
 * Disable properties of a column.
 * @param {Object} column - The column object whose properties need to be disabled.
 * @returns {void}
 */
function setColumnPropertiesAsHidden( column ) {
    column.hiddenFlag = true;
    column.isEnabled = false;
    column.visible = false;
    column.isFilteringEnabled = false;
    column.dbValue = false;
}

/**
 * Collects unique objects from an array based on a specified property name.
 * 
 * @param {Array} objects The array of objects to filter.
 * @param {string} propertyName The name of the property to use for uniqueness.
 * @returns {Array} An array containing unique objects based on the specified property.
 */
function getUniqueColumnObjects( objects, propertyName ) {
    const uniqueObjectsMap = new Map();
    objects.forEach( obj => {
        const propertyValue = obj[propertyName];

        // Check if the property value already exists in the Map
        if ( !uniqueObjectsMap.has( propertyValue ) ) {
            // If not, add the object to the Map with the property value as the key
            uniqueObjectsMap.set( propertyValue, obj );
        }
    } );
    return Array.from( uniqueObjectsMap.values() );
}

/**
 * Finds and returns the primary work area current column configuration object.
 *
 * @param {Array} savedColumnConfigs - An array of column configuration objects.
 * @returns {Object|undefined} - The column configuration object where isCurrent is true, or undefined if not found.
 */
function getCurrentPrimaryWorkAreaColumnConfig( savedColumnConfigs ) {
    return savedColumnConfigs.find( columnConfig => columnConfig.isCurrent === true );
}

/**
 * Filters the provided columns based on the non DCP properties.
 * @param {Array} columns - The array of columns to filter.
 * @returns {Array} The filtered array containing only non DCP properties.
 */
function filterNonDCPPropsFromProvidedColumns( columns ) {
    return columns.filter( column => !_checkIfDCPProperty( column.propertyName ) ); // DCP not supported to export
}


/**
 * Invokes a getOrResetColumnConfigExportInput SOA to retrieve or reset UI column configuration.
 * @param {Object} defaultColumnConfig - The default column configuration.
 * @param {string} primaryWorkAreaColumnConfigType - The primary work area column configuration type.
 * @returns {Promise} A promise that resolves with the retrieved or reset column configuration details.
 */
function invokeGetOrResetUIColumnConfigsSoa( defaultColumnConfig, primaryWorkAreaColumnConfigType ) {
    let typeNames = primaryWorkAreaColumnConfigType;
    const inputData = {
        getOrResetUiConfigsIn: getOrResetColumnConfigExportInput( typeNames )
    };
    return soaSvc.postUnchecked( 'Internal-AWS2-2023-06-UiConfig', 'getOrResetUIColumnConfigs4', inputData ).then( function( response ) {
        if( response.columnConfigurations && response.columnConfigurations.length > 0 &&
            response.columnConfigurations[ 0 ].columnConfigurations &&
            response.columnConfigurations[ 0 ].columnConfigurations.length > 0 &&
            response.columnConfigurations[ 0 ].columnConfigurations[ 0 ].columns &&
            response.columnConfigurations[ 0 ].columnConfigurations[ 0 ].columns.length > 0 ) {
            return {
                columnConfig: response.columnConfigurations[ 0 ].columnConfigurations[ 0 ],
                columnConfigDetails: defaultColumnConfig.columnConfigDetails,
                columnConfigName: defaultColumnConfig.columnConfigName,
                columnConfigUid: defaultColumnConfig.columnConfigUid,
                isAdmin: true,
                isCurrent: false,
                isModifiable: false
            };
        }
        return null;
    } );
}

/**
 * Retrieves the column configuration.
 * @returns The column configuration from the application context.
 */
function getColumnConfig() {
    if ( appCtxService.ctx.searchResponseInfo ) {
        return appCtxService.ctx.searchResponseInfo.columnConfig;
    }
    return null;
}

/**
 * Sets the isModifiable property to false if the primary work area column configuration
 * and the current export to Excel column configuration are the same.
 *
 * @param {Object} data - The data object containing arrangeData property.
 * @returns {Object} - The modified arrangeData data object.
 */
export let setCurrentColumnArrangementAsNonModifiable = function( data ) {
    let arrangeData = data.arrangeData;
    let primaryWorkAreaColumnArrangement = arrangeData.originalColumnConfig;
    let savedColumnConfigs = arrangeData.savedColumnConfigs;
    savedColumnConfigs.forEach( savedColumnConfig => {
        if ( savedColumnConfig.columnConfigUid === primaryWorkAreaColumnArrangement.columnConfigUid && primaryWorkAreaColumnArrangement.isModifiable ) {
            primaryWorkAreaColumnArrangement.isModifiable = false;
            savedColumnConfig.isModifiable = false;
        }
    } );
    return { arrangeData: arrangeData };
};

const exports = {
    getApplicationFormat,
    getTemplateNameForExport,
    getInputObjects,
    getTargetObjectsToExportForExcel,
    getExportOptionValueForExcel,
    getSelectedProperties,
    prepareColumnList,
    processExportTemplatesResponse,
    createListModelObjectsFromStrings,
    getClientScopeUri,
    updateExportProperties,
    getColumnConfigUid,
    setDefaultColumnArrangement,
    updateArrangeClientScopeUICtx,
    getOrResetColumnConfigExportInput,
    filterNonDcpProperties,
    setExcelTemplateAsReqDefault,
    setCurrentColumnArrangementAsNonModifiable,
    updateArrangeColumnData,
    updateNewArrangementCheckboxEditability
};
export default exports;
