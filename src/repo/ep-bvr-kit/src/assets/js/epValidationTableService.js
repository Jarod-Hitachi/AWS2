// Copyright (c) 2023 Siemens
/**
 * Service for validation results table view and details table views
 *
 * @module js/epValidationTableService
 */

import _ from 'lodash';
import tableSvc from 'js/splmTablePublishedService';
import awTableService from 'js/awTableService';
import awColumnSvc from 'js/awColumnService';
import epLoadService from 'js/epLoadService';
import epLoadInputHelper from 'js/epLoadInputHelper';
import { constants as epLoadConstants } from 'js/epLoadConstants';
import viewModelObjectService from 'js/viewModelObjectService';
import epValidationContextService from 'js/epValidationContextService';
import epValidationCellRenderer from 'js/epValidationCellRenderer';
import appCtxService from 'js/appCtxService';

const EP_VALIDATION_RESULTS = 'epValidationResults';
const EP_VALIDATION_INPUT = 'epValidationInput';
const EP_VALIDATION_GET_NEW_RESULTS = 'epValidationGetNewResults';
const EP_VALIDATION_COLUMNS = 'epValidationColumns';
const EP_VALIDATION_RESULTS_AVAILABLE = 'epValidationResultsAvailable';

/**
 * Creates a property attribute
 * @param  {String}  input - the input object to be converted to property attribute form
 * @return {String} - the input object as a property attribute form
 */
function createPropAttr( input ) {
    return {
        type: 'STRING',
        isRequired: false,
        isEditable: false,
        dbValue: '',
        labelPosition: '',
        displayValue: input,
        uiValue: input,
        displayName: input,
        requiredText: input
    };
}

/**
 * Creates a validation table column
 * @param  {String}  columnName - the name of the column
 * @param  {Boolean}  render - true, add cell render
 * @param  {Number}  width - Width of column
 * @return {Object} - an aw column
 */
function createColumn( columnName, render, width ) {
    let realWidth = '*';
    if( width > 0 ) {
        realWidth = width;
    }
    let column = awColumnSvc.createColumnInfo( {
        name: columnName,
        propertyName: columnName,
        typeName: 'ValidationColumnType',
        minWidth: 150,
        width: realWidth,
        enableFiltering: false,
        enableColumnResizing: true,
        enablePinning: false,
        enableSorting: false
    } );
    if( render ) {
        column.cellRenderers = [ cellRenderer() ];
    }
    return column;
}

/**
 * Build table columns for validation details table
 *
 * @param {Object} dataProvider - the table data provider
 * @param {Object} columns - columns
 */
function createDetailColumns( dataProvider, columns ) {
    let tableColumns = [];

    columns.forEach( function( column ) {
        let columnWidth = column.hasOwnProperty( 'width' ) ? column.width : 0;
        let columnNeedsRenderer = column.hasOwnProperty( 'cellRenderer' ) ? column.cellRenderer : false;
        tableColumns.push( createColumn( column.name, columnNeedsRenderer, columnWidth ) );
    } );

    dataProvider.columnConfig = {
        columns: tableColumns
    };
}

/**
 * Finds model object by uid
 * @param  {Object}  modelObjects - array of model objects to search
 * @param  {Object}  uid - uid of object to find
 * @return {Object} - the model object matching input uid
 */
function getModelObjectByUid( modelObjects, uid ) {
    for( let object in modelObjects ) {
        let currentObject = modelObjects[ object ];
        if( uid === currentObject.uid ) {
            return currentObject;
        }
    }
    return null;
}
/**
 * Message View passes process tree selection to context for Run Command
 * @param  {Object}  inputObject - the process tree selection
 */
function setInputObject( inputObject ) {
    if( !_.isEmpty( inputObject ) && inputObject !== 'null' ) {
        inputObject = !Array.isArray( inputObject ) ? [ inputObject ] : inputObject;
        epValidationContextService.setEpValidationContext( EP_VALIDATION_INPUT, { inputObject } );
    } else if( _.isEmpty( inputObject ) ) {
        epValidationContextService.setEpValidationContext( EP_VALIDATION_INPUT, {} );
    }
}

/**
 * Creates validation results table data
 * @param  {Object}  dataProvider - the table dataProvider
 * @param  {Array}  columns - array of column info
 * @param  {Array}  activeFilters - Array with active filter values
 * @return {Object} - the table row contents
 */
function getColumnsData( dataProvider, columns, activeFilters ) {
    // get the server results from the context

    const epValidationContext = epValidationContextService.getEpValidationContext();
    const validationResults = epValidationContext[ EP_VALIDATION_RESULTS ];
    const testedObjects = _.cloneDeep( validationResults.relatedObjects );
    //We are not using mfgValidationOverallResults as of now
    delete testedObjects.mfgValidationOverallResults;
    const testedModelObjects = validationResults.loadedObjects.mfgValidationResults;

    createDetailColumns( dataProvider, columns );
    let columnNames = [];
    const columnInfoArray = dataProvider.columnConfig.columns;
    for( let columnInfoEntry in columnInfoArray ) {
        columnNames.push( columnInfoArray[ columnInfoEntry ].propertyName );
    }

    epValidationContextService.setEpValidationContext( EP_VALIDATION_COLUMNS, columnNames );
    // create the table data by row
    let rowsObjects = [];
    for( let testedObject in testedObjects ) {
        let rowValues = []; // columns: bomline,summary,test1...testn
        // the additional properties has the validation test results per tested object
        const additionalProperties = testedObjects[ testedObject ].additionalPropertiesMap2;
        let summary = additionalProperties.mfgValidationSummaryResults[0];
        if( additionalProperties.hasOwnProperty( 'mfgValidationSummaryResults' ) ) {
            delete additionalProperties.mfgValidationSummaryResults;
        }
        let vmo = viewModelObjectService.constructViewModelObjectFromModelObject( testedObject );
        vmo.uid = testedObject;
        const modelObject = getModelObjectByUid( testedModelObjects, vmo.uid );
        const objectName = modelObject.props.object_string.uiValues[ 0 ];
        rowValues.push( createPropAttr( objectName ) ); // BOMLine column value

        // collect the validation test pass/fail status from context data
        for( let prop in additionalProperties ) {
            let propValueArray = additionalProperties[ prop ];
            rowValues.push( createPropAttr( propValueArray[ 2 ] ) );
        }
        // now populate the vmo prop column data with the row value data
        vmo.props[ columnNames[ 0 ] ] = rowValues[ 0 ];
        vmo.props[ columnNames[ 1 ] ] = createPropAttr( summary );
        rowsObjects.push( vmo );
    }
    // To fix validation results showing packed lines with quantity
    const BOMLineValues = new Set();
    for( let rowsObject in rowsObjects ) {
        BOMLineValues.add( rowsObjects[ rowsObject ].props[ 'BOM Line' ].displayValue );
    }

    for( let rowsObject in rowsObjects ) {
        let val = String( rowsObjects[ rowsObject ].props[ 'BOM Line' ].displayValue );
        for( let i of BOMLineValues.values() ) {
            if( val.includes( i ) && val !== i ) {
                rowsObjects[ rowsObject ].props[ 'BOM Line' ].displayValue = i;
                rowsObjects[ rowsObject ].props[ 'BOM Line' ].uiValue = i;
                rowsObjects[ rowsObject ].props[ 'BOM Line' ].displayName = i;
                rowsObjects[ rowsObject ].props[ 'BOM Line' ].requiredText = i;
            }
        }
    }

    let filteredRowsObjects = activeFilters.length > 0 ? rowsObjects.filter( el => activeFilters.includes( el.props['Overall Result'].uiValue ) ) : rowsObjects;

    const totalRows = Object.keys( filteredRowsObjects ).length;

    return {
        filteredRowsObjects,
        totalRows
    };
}
/**
 * Creates validation results detail table data
 * @param  {String}  selectedObject - the decl view model of the object selected in results table
 * @param  {Object}  dataProvider - the table dataProvider
 * @return {Object} - the table row contents
 */
function getDetailColumnsData( selectedObject, dataProvider ) {
    const epValidationContext = epValidationContextService.getEpValidationContext();
    const validationResults = epValidationContext[ EP_VALIDATION_RESULTS ];
    const testedObjects = _.cloneDeep( validationResults.relatedObjects );
    //We are not using mfgValidationOverallResults as of now
    delete testedObjects.mfgValidationOverallResults;
    // collect column info : Test Name, Message Type , Message
    const columnNames = [];
    let columnInfoArray = dataProvider.columnConfig.columns;
    for( let columnInfoEntry in columnInfoArray ) {
        columnNames.push( columnInfoArray[ columnInfoEntry ].propertyName );
    }
    let rowsObjects = [];
    // find the selectedObject in the context data so we can get the validation message information
    for( let testedObject in testedObjects ) {
        if( selectedObject[ 0 ].uid === testedObject ) {
            const additionalProperties = testedObjects[ testedObject ].additionalPropertiesMap2;
            delete additionalProperties.mfgValidationSummaryResults;
            // There will be a message for each validation test
            for( let prop in additionalProperties ) {
                let vmo = viewModelObjectService.constructViewModelObjectFromModelObject( selectedObject[ 0 ] );
                vmo.uid = testedObject + '_' + prop;
                let propValueArray = additionalProperties[ prop ];
                vmo.props = [];
                // validation result message information
                vmo.props[ columnNames[ 0 ] ] = createPropAttr( propValueArray[ 1 ] );
                vmo.props[ columnNames[ 1 ] ] = createPropAttr( propValueArray[ 2 ] );
                vmo.props[ columnNames[ 2 ] ] = createPropAttr( propValueArray[ 4 ] );
                rowsObjects.push( vmo );
            }
        }
    }
    const totalRows = Object.keys( rowsObjects ).length;
    let loadResult = awTableService.createTableLoadResult( totalRows );
    //Used to sort the details table
    const sortList = [ 'Fail', 'Warning', 'Pass', 'NA' ];
    const sortedRowsObj = rowsObjects.sort( ( a, b ) => {
        return (
            sortList.indexOf( a.props.Result.uiValue ) - sortList.indexOf( b.props.Result.uiValue )
        );
    } );

    loadResult.searchResults = sortedRowsObj;
    loadResult.totalFound = 0;
    return loadResult;
}
/**
 * Table Cell Renderer for PL Table
 * @return {Object} - cell content
 */
const cellRenderer = function() {
    return {
        action: function( column, vmo, tableElem, rowElem ) {
            if( column.index === 0 || vmo.props.hasOwnProperty( 'Result' ) && vmo.props.Result.uiValue === 'NA'  ) {
                return null;
            }
            const cellContent = tableSvc.createElement( column, vmo, tableElem, rowElem );
            epValidationCellRenderer.validationStatusRenderer( vmo, cellContent, column.field );
            return cellContent;
        },
        condition: function() {
            return true;
        }
    };
};
/**
 * Run validation checks
 *
 * @param {String} addLoadParams addLoadParams
 * @return {null}  - returns if invalid objUid
 * TODO:  change this to take selected lines from the Process Tree
 */
function runValidationChecks( addLoadParams ) {
    const objUids = [];
    const epValidationContext = epValidationContextService.getEpValidationContext();
    const validationInputs = epValidationContext[ EP_VALIDATION_INPUT ].inputObject;
    epValidationContextService.clearContext();
    epValidationContextService.setEpValidationContext( EP_VALIDATION_GET_NEW_RESULTS, false );
    epValidationContextService.setEpValidationContext( EP_VALIDATION_RESULTS_AVAILABLE, false );
    for( let object in validationInputs ) {
        objUids.push( validationInputs[ object ].uid );
    }

    const loadtypeInput = epLoadInputHelper.getLoadTypeInputs( epLoadConstants.MFG_VALIDATIONS, objUids, '', '', addLoadParams );
    appCtxService.updatePartialCtx( 'epValidationContext.epValidationInputForRun', validationInputs );
    return epLoadService.loadObject( loadtypeInput, false ).then(
        function( response ) {
            if( response.ServiceData ) {
                let loadedObjects = response.loadedObjectsMap;
                let relatedObjects = response.relatedObjectsMap;
                epValidationContextService.setEpValidationContext( EP_VALIDATION_RESULTS, { loadedObjects, relatedObjects } );
                epValidationContextService.setEpValidationContext( EP_VALIDATION_GET_NEW_RESULTS, false );
            }
        }
    ).then( () => appCtxService.updatePartialCtx( 'epValidationContext.epValidationResultsAvailable', true ) );
}

/**
 *
 * @param {*} selection selection
 * @returns {Object} initData
 */
export function updateDataToTable( selection ) {
    const initData = {};
    initData.selection = selection;
    initData.title = {
        dispValue: selection[ 0 ].props[ 'BOM Line' ].displayValue
    };
    return initData;
}

/**
 * Sets the active value of filter in activeFilterArray.
 * @param { object } selectedFilter - selected filter
 * @param { Array } activeFilterArray - active filters array
 *
 * @return {Array} activeFilterArray - updated list of filters
 */
export function setActiveValueForFilter( selectedFilter, activeFilterArray ) {
    let selectedFilterValue = selectedFilter.labelDisplayName;
    if( selectedFilterValue === 'Error' ) {
        selectedFilterValue = 'Fail';
    }
    if( selectedFilter.selected === true ) {
        activeFilterArray.push( selectedFilterValue );
    } else{
        activeFilterArray = activeFilterArray.filter( item => item !== selectedFilterValue );
    }

    return activeFilterArray;
}

/**
 * Clear the selection of validation filter chips.
 * @param { Array } filterChips - Chip list
 *
 * @return {Array} filterChips - updated Chip list
 */
export function clearFilterSelection( filterChips ) {
    return filterChips.forEach( ( chip ) => chip.selected = false );
}

export default {
    setInputObject,
    getColumnsData,
    getDetailColumnsData,
    createDetailColumns,
    runValidationChecks,
    updateDataToTable,
    setActiveValueForFilter,
    clearFilterSelection
};
