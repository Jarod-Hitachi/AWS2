// @<COPYRIGHT>@
// ==================================================
// Copyright 2023.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@
/**
 * Service for mfe table views
 *
 * @module js/mfeColumnService
 */
import _ from 'lodash';
import i18n from 'i18n/mfeUtilsMessages';
import preferenceService from 'soa/preferenceService';
import messagingService from 'js/messagingService';
import conditionService from 'js/conditionService';
import tcPropConstants from 'js/constants/tcPropertyConstants';
import awColumnSvc from 'js/awColumnService';
import awPromiseService from 'js/awPromiseService';
import appCtxService from 'js/appCtxService';
import clientMetaModel from 'soa/kernel/clientMetaModel';
import viewModelObjectService from 'js/viewModelObjectService';

const DEFAULT_COLUMN = {
    enableFiltering: false,
    enableColumnResizing: true,
    enablePinning: false,
    enableSorting: false,
    enableCellEdit: false,
    enableColumnHiding: true,
    enableColumnMoving: true,
    columnWidth: 100,
    name: undefined,
    propertyDisplayName: undefined,
    displayName: undefined,
    propertyName: undefined
};

/**
 * @param {object} columnProvider - the table column provider
 * @param {Object} viewModelData - the data of the view model which uses this service
 * @param {String} nameColumn -  Column name
 * @param {String} objPropertyName - Column Property name
 * @param {object} objType - Type
 * @param {String[]} typeNames - Array of types
 * @param {Object} columnWidth - column with of table
 * @param {String}  minWidth -  column minWidth
 * @param {string} tableCmdColumnPropName - the table column property name we want to display our commands icons
 * @param {string} tableTreeNavColumnPropName - the table column property name we want to display our expand icon
 * @param {Number}  columnOrder -  Column sequence number
 * @param {Array}  readOnlyColumns -  list of read only columns
 * @param {Array}  enableColumnHiding -  flag for enabling hiding columns
 * @return {AwTableColumnInfo} Newly created AwTableColumnInfo object.
 */
function getColumnInfo( columnProvider, viewModelData, nameColumn, objPropertyName, objType, typeNames, columnWidth, minWidth,
    tableCmdColumnPropName, tableTreeNavColumnPropName, columnOrder, readOnlyColumns, enableColumnHiding ) {
    const columnOptions = {};

    if( columnProvider ) {
        Object.entries( columnProvider ).forEach( ( [ key, value ] ) => {
            if( key !== 'clientColumns' && key !== 'columnInfos' && key !== 'alwaysVisibleColumns' && !key.includes( 'Action' ) && value ) {
                columnOptions[ key ] = value;
            }
        } );
    }
    if( columnProvider.columnInfos ) {
        const columnInfo = columnProvider.columnInfos.find( ( column ) => column.name === objPropertyName );
        if( columnInfo ) {
            if( columnInfo.visibleWhen && !conditionService.evaluateConditionExpression( columnInfo.visibleWhen, viewModelData ) ) {
                return null;
            }
            Object.entries( columnInfo ).forEach( ( [ key, value ] ) => {
                columnOptions[ key ] = value;
            } );
        }
    }
    if( isNaN( columnWidth ) || columnWidth === '' ) {
        if( nameColumn ) {
            columnOptions.width = 200;
        }
    } else {
        columnOptions.width = parseInt( columnWidth );
    }

    let isLink = false;
    const type = clientMetaModel.getType( objType );
    if( type && type.propertyDescriptorsMap[ objPropertyName ] ) {
        const { valueType, isArray } = type.propertyDescriptorsMap[ objPropertyName ];
        const propertyType = viewModelObjectService.getClientPropertyType( valueType, isArray );
        if( _.startsWith( propertyType, 'OBJECT' ) ) {
            isLink = true;
        }
    }

    const isTreeNavigation = tableTreeNavColumnPropName === objPropertyName;
    // modifiable = not read only AND not link AND not navigation
    const modifiable = !_.includes( readOnlyColumns, objPropertyName ) && !isLink && !isTreeNavigation;

    return awColumnSvc.createColumnInfo( {
        ...DEFAULT_COLUMN,
        ...columnOptions,
        name: objPropertyName,
        propertyName: objPropertyName,
        typeName: objType,
        typeNames: typeNames,
        minWidth: minWidth,
        isTableCommand: tableCmdColumnPropName === objPropertyName,
        isTreeNavigation,
        columnOrder: columnOrder,
        modifiable,
        enableColumnHiding: enableColumnHiding
    } );
}

/**
 * Create column info
 *
 * @param {Object} column - the column data
 *
 * @return {AwTableColumnInfo} Newly created AwTableColumnInfo object.
 */
function createHardCodedClientColumnInfo( column = {} ) {
    return awColumnSvc.createColumnInfo( {
        ...DEFAULT_COLUMN,
        name: column.name,
        propertyDisplayName: column.propertyDisplayName,
        propertyName: column.propertyName !== '' ? column.propertyName : '',
        minWidth: 30,
        width: column.width ? column.width : 30,
        enableColumnResizing: column.name !== 'icon',
        displayName: column.displayName || column.propertyDisplayName,
        enableColumnHiding: false,
        enableSorting: column.enableSorting ? column.enableSorting : false,
        hardCodedClientColumn: true,
        enableColumnMoving: false,
        modifiable: false
    } );
}

/**
 * Build table columns and the columns property policy from the passed in object properties
 *
 * @param {Object} createColumnsInput - createColumnsInput
 * @param {String} preferenceName - the preference name which contains the list of object properties to display as a column in the table
 * @param {Object} dataProvider - the table data provider
 * @param {object} columnProvider - the table column provider
 * @param {Object} additionalPolicyObjects - additional objects to add to policy
 * @param {string} tableCmdColumnPropName - the table column property name we want to display our commands icons
 * @param {string} tableTreeNavColumnPropName - the table column property name we want to display our expand icon
 * @param {int} treeNavigationColumnIndex - the expandable column index
 * @param {Object} viewModelData - the data of the view model which uses this service
 * @return {promise<null>} returns a promise which is resolved once we finished to create the columns
 */
function createColumns( createColumnsInput ) {
    const {
        preferenceName,
        dataProvider,
        columnProvider = {},
        additionalPolicyObjects = {},
        tableCmdColumnPropName = '',
        tableTreeNavColumnPropName = '',
        treeNavigationColumnIndex = '',
        viewModelData,
        readOnlyColumns = [],
        enableColumnHiding = true
    } = createColumnsInput;

    if( typeof preferenceName !== 'string' || preferenceName === '' || !dataProvider ) {
        return awPromiseService.instance.reject( null );
    }

    const preferenceValues = appCtxService.getCtx( 'preferences.' + preferenceName );
    if( _.isEmpty( preferenceValues ) ) {
        const noPrefValueError = i18n.noPreferenceValueError.format( preferenceName );
        messagingService.showError( noPrefValueError );
        return awPromiseService.instance.reject( noPrefValueError );
    }
    const propPolicy = {
        types: additionalPolicyObjects && additionalPolicyObjects.types ? additionalPolicyObjects.types : []
    };

    let [ shouldBeAddedAtEnd, shouldNotBeAddedAtEnd ] = _.partition( columnProvider.clientColumns, function( cc ) { return cc.shouldBeAddedAtEnd; } );
    let tableColumns = [];
    if( shouldNotBeAddedAtEnd.length > 0 ) {
        // Pushes client columns at the starting of the tableColumns
        tableColumns = mappingClientColumnAndColumnInfo( shouldNotBeAddedAtEnd );
    }

    let nameColumn = null;
    _.uniq( preferenceValues ).forEach( ( column ) => {
        let [ objType, objPropertyName, columnWidth, hiddenFlag, columnOrder ] = column.split( '.' );

        //if hidden flag is not defined then show it in available column list in column config popup
        hiddenFlag = hiddenFlag !== '' && hiddenFlag !== undefined && ( hiddenFlag === 'false' || hiddenFlag === 'true' ) ? JSON.parse( hiddenFlag ) : true;
        if( !nameColumn && ( objPropertyName === tcPropConstants.OBJECT_STRING || objPropertyName === tcPropConstants.BL_REV_OBJECT_NAME ) ) {
            nameColumn = objPropertyName;
        }
        if( !objType || !objPropertyName ) {
            return;
        }
        const typeNames = objType.split( ',' );
        objType = typeNames[ 0 ];
        updatePolicy( propPolicy, typeNames, objPropertyName );
        let createdCol = getColumnInfo( columnProvider, viewModelData, nameColumn, objPropertyName, objType, typeNames, columnWidth, 25,
            tableCmdColumnPropName, tableTreeNavColumnPropName, columnOrder, readOnlyColumns, enableColumnHiding );
        if( createdCol ) {
            //Column config is only supported for assembly table for now
            let alwaysVisibleColumns = columnProvider.alwaysVisibleColumns;
            updateVisibleColumn( createdCol, alwaysVisibleColumns, hiddenFlag );
            tableColumns.push( createdCol );
        }
    } );

    if( shouldBeAddedAtEnd.length > 0 ) {
        // Pushes client columns at the end of the tableColumns
        tableColumns = [ ...tableColumns, ...mappingClientColumnAndColumnInfo( shouldBeAddedAtEnd ) ];
    }
    if( tableTreeNavColumnPropName === '' && treeNavigationColumnIndex !== '' ) {
        tableColumns[ treeNavigationColumnIndex ].isTreeNavigation = true;
    }
    dataProvider.columnConfig = { columns: tableColumns };
    dataProvider.policy = propPolicy;

    return awPromiseService.instance.resolve( {
        columnConfig: {
            columns: tableColumns
        },
        policy: propPolicy
    } );
}

/**
 * Update Policy
 *
 * @param {Object} propPolicy - policy object
 * @param {String[]} typeNames - Array of types
 * @param {String} objPropertyName - property name
 *
 */
function updatePolicy( propPolicy, typeNames, objPropertyName ) {
    // when the property is defined on multiple types, update the policy for all types
    typeNames.forEach( ( type ) => {
        const policyEntry = _.find( propPolicy.types, ( { name } ) => name === type );
        if( policyEntry ) {
            policyEntry.properties.push( { name: objPropertyName } );
        } else {
            propPolicy.types.push( {
                name: type,
                properties: [ { name: objPropertyName } ]
            } );
        }
    } );
}

/**
 * Update Policy
 *
 * @param {Object} columnInfo - Column Object
 * @param {Array} alwaysVisibleColumns - Always visible column in table
 * @param {boolean} hiddenFlag - to hide column
 */
function updateVisibleColumn( columnInfo, alwaysVisibleColumns, hiddenFlag ) {
    //Object string will always be visible for table and should not be shown in the column config popup
    if( alwaysVisibleColumns && Array.isArray( alwaysVisibleColumns ) ) {
        if( alwaysVisibleColumns.includes( columnInfo.propertyName ) ) {
            columnInfo.enableColumnHiding = false;
            hiddenFlag = false;
            columnInfo.enableColumnMoving = false;
        }
        columnInfo.hiddenFlag = hiddenFlag;
    }
}

/**
 *
 * @param {Array} allColumns - All columns including hidden client columns
 * @param {Array} updatedColumns - Table columns with their modified values
 * @return {Array} return new column config array
 */
function getModifiedColumnConfigValues( allColumns, updatedColumns ) {
    let updatedColumnConfigValues = [];
    let propNameToColumns = getPropertyNameToColumnConfig( allColumns );
    let clientIndex = 10;
    let index = 100;
    let alwaysVisibleColumns = allColumns.filter( ( val ) => !val.enableColumnHiding );

    alwaysVisibleColumns.forEach( ( col ) => {
        let column = col;
        if( col.hardCodedClientColumn ) {
            column = col;
            column.columnOrder = clientIndex;
            clientIndex += 10;
        } else {
            column = col;
            column.columnOrder = index;
            index += 100;
        }

        updatedColumnConfigValues.push( column );
    } );

    updatedColumns.forEach( ( col ) => {
        let column = propNameToColumns[ col.propertyName ];
        column.hiddenFlag = col.hiddenFlag;
        column.columnOrder = index;
        index += 100;
        updatedColumnConfigValues.push( column );
    } );
    updatedColumnConfigValues = _.sortBy( updatedColumnConfigValues, function( column ) { return column.columnOrder; } );
    return updatedColumnConfigValues;
}

/**
 * Save the resized columns width
 *
 * @param {String} preferenceName - the preference name which contains the list of object properties to display as a column in the table with each column width
 * @param {Object} updatedColumns - the table columns with their width
 * @param {Object} dataProvider - dataProvider
 * @returns {Promise} promise
 *
 */
export function saveModifiedColumns( preferenceName, updatedColumns, dataProvider ) {
    const newPrefValue = [];
    let newColumnConfig = [];
    if( updatedColumns && updatedColumns.length > 0 ) {
        let allColumns = dataProvider && dataProvider.columnConfig.columns;
        if( allColumns && allColumns !== null && allColumns.length !== updatedColumns.length ) {
            newColumnConfig = getModifiedColumnConfigValues( allColumns, updatedColumns );
            dataProvider.columnConfig.columns = newColumnConfig;
        } else {
            // Push all columns to save resized columns width
            newColumnConfig.push( ...updatedColumns );
        }
        newColumnConfig.forEach( ( column ) => {
            //to avoid adding hard coded client columns which aren't mentioned in the preference
            if( !column.hardCodedClientColumn ) {
                let defaultColumnWidth = column.drawnWidth ? column.drawnWidth : column.width;
                newPrefValue.push( [ column.typeNames, column.propertyName, defaultColumnWidth, column.hiddenFlag, column.columnOrder ].join( '.' ) );
            }
        } );
        return preferenceService.setStringValue( preferenceName, newPrefValue ).then( () => {
            // THE BELOW CODE IS A WORKAROUND FOR LCS ISSUE
            // LCS-1006002 - Preferences service does not update the ctx when setting a new value
            // ONCE THE ABOVE IS FIXED, THE CODE SHOULD BE REMOVED
            appCtxService.updatePartialCtx( `preferences.${preferenceName}`, newPrefValue );
            // END OF WORKAROUND
            if( dataProvider ) {
                postProcessSaveAndLoadFunction( dataProvider );
            }
            return newColumnConfig;
        } );
    }

    return awPromiseService.instance.resolve();
}

/**
 * This method created mapping with client column & hard coded client info
 * @param {Array} clientColumnArray - clientColumnArray
 * @return {Array} - return an array of column objects
 */
function mappingClientColumnAndColumnInfo( clientColumnArray ) {
    return _.compact( _.flatMap( clientColumnArray, ( column ) => {
        if( column.clientColumn ) {
            if( column.visibleWhen && column.visibleWhen === 'false' ) {
                return null;
            }
            return createHardCodedClientColumnInfo( column );
        }
        return null;
    } ) );
}

/**
 *  build a map of columnconfig as value and  propertyName as key
 * @param {Array} columns columns
 * @returns{Object} object
 */
function getPropertyNameToColumnConfig( columns ) {
    let propNameToColumns = {};
    _.forEach( columns, function( column ) {
        if( column.propertyName ) {
            propNameToColumns[ column.propertyName ] = column;
        } else if( column.name ) {
            propNameToColumns[ column.name ] = column;
        }
    } );

    return propNameToColumns;
}

/**
 * @param {Object} dataProvider dataProvider
 */
function postProcessSaveAndLoadFunction( dataProvider ) {
    dataProvider.newColumns = null;
    dataProvider.gridContextDispatcher( {
        type: 'COLUMN_CONFIG_UPDATE',
        columnConfig: dataProvider.columnConfig
    } );
}

/**
 *
 * @param {String} preferenceName preference name
 * @param {Array} defaultColumn defaultColumn
 * @returns {columnsToDisplay} columns names to display
 */
async function mfeGetColumnNamesToDisplay( preferenceName, defaultColumn ) {
    let preferenceValues = [];
    preferenceValues = await preferenceService.getStringValues( preferenceName );
    if( preferenceValues && defaultColumn ) {
        const columns = defaultColumn.concat( preferenceValues );
        let columnsToDisplay = columns.filter( ( item, index ) => columns.indexOf( item ) === index );
        await preferenceService.setStringValue( preferenceName, columnsToDisplay );
        return columnsToDisplay.map( ( item ) => {
            return { name: item.substring( 13 ) };
        } );
    }
    await preferenceService.setStringValue( preferenceName, defaultColumn );
    return defaultColumn.map( ( item ) => {
        return { name: item.substring( 13 ) };
    } );
}

export default {
    createColumns,
    saveModifiedColumns,
    createHardCodedClientColumnInfo,
    mfeGetColumnNamesToDisplay
};
