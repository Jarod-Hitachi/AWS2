// Copyright 2023 Siemens Product Lifecycle Management Software Inc.

/**
 * Defines {@link indexerSubscribingProcessService}
 *
 * @module js/indexerSubscribingProcessService
 */
import _ from 'lodash';
import uwPropertySvc from 'js/uwPropertyService';
import AwPromiseService from 'js/awPromiseService';
import localSvc from 'js/localeService';
import indexerAdminConstants from './indexerAdminConstants';

var exports = {};

/**
   * Get ViewModel objects list for objects
   * @param {Object} objects get objects having name, value as key
   * @returns {Object} ViewModel's object list
   */
export let getObjectListVmos = function( objects ) {
    var tmpProps = getObjects( objects );
    var tmpObjects = tmpProps;

    var i = 0;
    for( const [ objectIdx, objectDataRow ] of Object.entries( objects ) ) {
        var props = {};
        var objAttr = objects[ objectIdx ];

        for( const [ objPropName, objPropVal ] of Object.entries( objAttr ) ) {
            let convertedValue = objPropVal;
            if( objPropName === indexerAdminConstants.SUBSCRIBINGTABLE_COLUMN2INTERNALNAME ) {
                convertedValue = getConvertedDateValue( objPropVal );
            }
            props[ objPropName ] = createCell( objPropName, convertedValue );
        }
        tmpObjects[ i ].props = props;
        i++;
    }
    return tmpObjects;
};

/**
   * Converts date in format 'DD-MM-YYYYTHH:MM:SS' date value in format 'MMM DD,YYYY, HH:MM AM/PM'
   * @param {String} objPropVal date string in format 'DD-MM-YYYYTHH:MM:SS'
   * @returns {String} date in format 'MMM DD,YYYY, HH:MM AM/PM'
   */
export let getConvertedDateValue = function( objPropVal ) {
    const timestamp = objPropVal;
    const dateObj = new Date( timestamp );

    const options = {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    };

    return dateObj.toLocaleString( localSvc.getLocale, options );
};

/**
 * Builds the columns for subscribing applications table as per the data type
 * @param {object} uwDataProvider data provider
 * @param {object} columnProvider column provider
 * @return {Object} promise for async call
 */
export let loadColumnsForObjectList = function( uwDataProvider, columnProvider ) {
    var deferred = AwPromiseService.instance.defer();

    var awColumnInfos = [];
    //get columns from column provider
    awColumnInfos = columnProvider.columns;

    uwDataProvider.columnConfig = {
        columns: awColumnInfos
    };

    deferred.resolve( {
        columnInfos: awColumnInfos
    } );
    return deferred.promise;
};

/**
 * Creates cell for given table
 * @param {String} key Column name
 * @param {Object} value Field value for cell
 * @return {Object} temp2 Returns the cell object
 */
let createCell = function( key, value ) {
    if( value === undefined || value === null ) {
        value = '';
    }
    var temp2 = {};
    temp2.name = key;
    temp2.propertyName = key;
    temp2.propertyDisplayName = key;
    temp2.dbValue = value.toString();
    temp2.dbValues = [ temp2.dbValue ];
    temp2.type = 'STRING';
    temp2.value = value.toString();
    temp2.displayValue = value.toString();
    temp2.uiValue = value.toString();
    return temp2;
};

/**
 * Created objects from the response for give type
 *
 * @param {Object} objects Objects
 * @returns {Object} cells
 */
let getObjects = function( objects ) {
    var cells = [];

    _.forEach( objects, function( object ) {
        let cell = uwPropertySvc.createViewModelProperty( object.name, object.name, object.ObjectType, '', object.name );
        cell.type = 'STRING';
        cell.typeIconURL = '';
        cells.push( cell );
    } );

    return cells;
};

/**
   * Get filtered list of subscribing application list and column config
   * @param {object} columnProvider column provider
   * @param {object} columnInfo column information
   * @param {Object} subscribingProcessList get objects having name, value as key
   * @param {Integer} startIndex dataprovider start index
   * @param {Integer} pageSize viewModel's pageSize
   * @returns {Object} filtered subscribing processes list
   */
export let getFilterSubscribingProcessListAndColumnConfig = function( columnProvider, columnInfo, subscribingProcessList, dataProvider, pageSize ) {
    //let subscribingProcessListSearchResults = getObjectListVmos( subscribingProcessList );
    if( columnProvider.columns.length === 0 ) {
        for( var attrColumn of columnInfo ) {
            var columnWidth = 280;
            const column = {
                displayName: attrColumn.displayName,
                isTableCommand: true,
                minWidth: columnWidth,
                name: attrColumn.internalName,
                width: '*',
                enableColumnMenu: false,
                enableColumnMoving: false,
                enableColumnHiding: false
            };
            columnProvider.columns.push( column );
        }
    }

    let endIndex = dataProvider.startIndex + pageSize;
    let filteredSubscribingProcesses = subscribingProcessList?.slice( dataProvider.startIndex, endIndex );
    let totalFound = subscribingProcessList?.length;
    if( totalFound && dataProvider.viewModelCollection.loadedVMObjects.length >= totalFound ) {
        dataProvider.update( subscribingProcessList, totalFound, { endReached: true } );
        filteredSubscribingProcesses = [];
    }
    return {
        filteredSubscribingProcesses: filteredSubscribingProcesses,
        totalFound: totalFound,
        columnProvider: columnProvider
    };
};

/**
   * Get all subscribing application list
   * @param {object} processList column provider
   * @returns {Object} subscribing processes list
   */
export let getSubscribingProcessObjectList = function( processList ) {
    let objectsList = [];

    _.forEach( processList, function( process ) {
        let tmpCell = {};
        tmpCell.AppID = process.name;
        tmpCell.LastProcessedDate = process.values[0];
        objectsList.push( tmpCell );
    } );
    return objectsList;
};

/**
   * Get subscribing application column infomation
   * @param {object} datai18n ViewModel's i18n data
   * @returns {Object} subscribing processes column infomation
   */
export let getSubscribingAppsColumns = function( datai18n ) {
    return [
        {
            displayName: datai18n.subcribingProcessColumn1,
            internalName: indexerAdminConstants.SUBSCRIBINGTABLE_COLUMN1INTERNALNAME
        },
        {
            displayName: datai18n.subcribingProcessColumn2,
            internalName: indexerAdminConstants.SUBSCRIBINGTABLE_COLUMN2INTERNALNAME
        }
    ];
};

export default exports = {
    getConvertedDateValue,
    getFilterSubscribingProcessListAndColumnConfig,
    getObjectListVmos,
    getSubscribingAppsColumns,
    getSubscribingProcessObjectList,
    loadColumnsForObjectList
};
