// Copyright (c) 2023 Siemens

/**
 * @module js/pca0SelectionSummaryDialogService
 **/

import appCtxSvc from 'js/appCtxService';
import awColumnSvc from 'js/awColumnService';
import awPromiseService from 'js/awPromiseService';
import exprGridSvc from 'js/pca0ExpressionGridService';
import localeService from 'js/localeService';
import pca0CommonUtils from 'js/pca0CommonUtils';
import pca0Constants from 'js/Pca0Constants';
import pca0PropertyPolicyService from 'js/pca0PropertyPolicyService';
import viewModelObjectSvc from 'js/viewModelObjectService';
import _ from 'lodash';
import $ from 'jquery';
import { getBaseUrlPath } from 'app';

var exports = {};

const userSelection = pca0Constants.SELECTION_TYPES.USER_SELECTION;
const defaultSelection = pca0Constants.SELECTION_TYPES.DEFAULT_SELECTION;
const systemSelection = pca0Constants.SELECTION_TYPES.SYSTEM_SELECTION;
const summarySelectionTypes = pca0Constants.SUMMARY_SELECTION_TYPES;
const localeTextBundle = localeService.getLoadedText( 'FullScreenConfigurationMessages' );
const localeCommonUtilsTextBundle = localeService.getLoadedText( 'ConfiguratorCommonMessages' );


/**
 * Function to add unavailable props to feature
 * @param {Object} currItem - current iteration object
 * @param {boolean} vmoExists - vmo exists or not for current item
 * @param {Object} vmoMap - vmo
 * @param {String} rootNodeModule - display name of the root module
 * @returns {Array} Updated current iteration object
 */
let _addSelectionAndPropsToFeature = ( currItem, vmoExists, vmoMap, rootNodeModule ) => {
    // Add selection type depending on selection state
    let isUnconfigured = _.get( currItem, 'props.isUnconfigured.0' );
    const selectionTypeData = _addSelectionTypeData( currItem.selectionState, isUnconfigured );
    currItem.selectionTypeData = selectionTypeData;

    let uiValue = currItem.familyId;
    if ( vmoMap && vmoMap.get( currItem.family ) ) {
        uiValue = _.get( vmoMap.get( currItem.family ), 'props.object_name.dbValue' );
    }
    //use the root mode for the user selections ( which dont't come via affectedNodes )
    let module = currItem.module;
    if( !module && rootNodeModule ) {
        module = rootNodeModule;
    }
    //adding localised data for selection type column
    let displaySelectionType = selectionTypeData.type;
    switch ( selectionTypeData.type ) {
        case summarySelectionTypes.USER:
            displaySelectionType = localeCommonUtilsTextBundle.user;
            break;
        case summarySelectionTypes.DEFAULT:
            displaySelectionType = localeCommonUtilsTextBundle.default;
            break;
        case summarySelectionTypes.SYSTEM:
            displaySelectionType = localeCommonUtilsTextBundle.system;
            break;
    }
    // Missing props which we need always for feature to render table
    let propsNeedToAdd = {
        family :  {
            name: 'family',
            type: 'STRING',
            value: uiValue,
            uiValue: uiValue
        },
        typeOfSelection :  {
            name: 'typeOfSelection',
            type: 'STRING',
            value: selectionTypeData.type,
            uiValue: displaySelectionType
        },
        module :  {
            name: 'module',
            type: 'STRING',
            value: module,
            uiValue: module
        }
    };
    // Add props to current object
    // check vmoExist or not if exist then add props from vmo
    // If not exist, add manually. (Those are nodes brought back by the expand call in all selection)
    currItem.props = vmoExists ? {
        ...vmoMap.get( currItem.nodeUid ).props,
        ...propsNeedToAdd
    } : {
        ...propsNeedToAdd,
        object_name:{
            name: 'object_name',
            type: 'STRING',
            value: currItem.valueText,
            uiValue: currItem.valueText
        }
    };
    return currItem;
};

/**
 * Function to add selection type for current interation object
 * @param {Int} selectionState - selection state of current iteration object
 * @returns {String} featureSelectionState depending on selectionState
 */
let _addSelectionTypeData = ( selectionState, isUnconfigured ) => {
    let selectionTypeData = {};
    let imageBasePath = getBaseUrlPath() + '/image/';
    if( userSelection.includes( selectionState ) ) {
        selectionTypeData.type = summarySelectionTypes.USER;
        if( userSelection[0] === selectionState ) {
            selectionTypeData.selectionTypeIcon = imageBasePath + pca0Constants.CFG_INDICATOR_ICONS.SVG_INDICATOR_TICK;
        } else {
            selectionTypeData.selectionTypeIcon = imageBasePath + pca0Constants.CFG_INDICATOR_ICONS.SVG_INDICATOR_NEGATIVE_SELECTION;
        }
    }
    if( defaultSelection.includes( selectionState ) ) {
        selectionTypeData.type = summarySelectionTypes.DEFAULT;
        selectionTypeData.selectionTypeIcon = imageBasePath + pca0Constants.CFG_INDICATOR_ICONS.SVG_INDICATOR_DEFAULT_SELECTION;
    }
    if( systemSelection.includes( selectionState ) ) {
        selectionTypeData.type = summarySelectionTypes.SYSTEM;
        selectionTypeData.selectionTypeIcon = imageBasePath + pca0Constants.CFG_INDICATOR_ICONS.SVG_INDICATOR_SYSTEM_SELECTION;
    }
    if( [ userSelection[0], defaultSelection[0], systemSelection[0] ].includes( selectionState ) ) {
        selectionTypeData.selectionStatusIcon = imageBasePath + pca0Constants.CFG_INDICATOR_ICONS.SVG_INDICATOR_TICK;
    } else {
        selectionTypeData.selectionStatusIcon = imageBasePath + pca0Constants.CFG_INDICATOR_ICONS.SVG_INDICATOR_NEGATIVE_SELECTION;
    }

    if( isUnconfigured ) {
        selectionTypeData.unconfiguredIcon = imageBasePath + pca0Constants.CFG_INDICATOR_ICONS.SVG_INDICATOR_CONFIGURED_OUT;
    }

    return selectionTypeData;
};

/**
 * Function to check current item is belong to selected state/filter or not
 * @param {String} selectedType - selection state of current iteration object
 * @param {Int} selectionState - selection state of current iteration object
 * @returns {Boolean} isValidTypeForItem depending on selectionState
 */
let _checkSelectionTypeForCurrent = ( selectedType, selectionState ) => {
    let isValidTypeForItem = false;
    if( selectedType === summarySelectionTypes.USER ) {
        isValidTypeForItem = userSelection.includes( selectionState );
    } else if ( selectedType === summarySelectionTypes.SYSTEM ) {
        isValidTypeForItem = systemSelection.includes( selectionState );
    } else if ( selectedType === summarySelectionTypes.DEFAULT ) {
        isValidTypeForItem = defaultSelection.includes( selectionState );
    } else if ( selectedType === summarySelectionTypes.ALL ) {
        isValidTypeForItem = true;
    }
    return isValidTypeForItem;
};

/**
* This function is responsible for handling filtering and sorting of the data.
*
* @param {ObjectArray} columnFilter column filters
* @param {ObjectArray} allSelection response from GET call
*
* @return {ObjectArray}  filtered result
*/
let _applyColumnFilter = ( columnFilter, allSelection ) => {
    return allSelection.filter( function( selected ) {
        return pca0CommonUtils.isFilterCriteriaSatisfied( selected.props[ columnFilter.columnName ].uiValue, columnFilter.values[ 0 ], columnFilter.operation );
    } );
};

/**
* This function is responsible for handling filtering and sorting of the data.
*
* @param {ObjectArray} allSelection response from GET call
* @param {ObjectArray} columnFilters column filters
* @param {Object} sortCriteria Sort criteria
*
* @return {ObjectArray}  paginated filtered result
*/
let _applySortAndFilterRowsInternal = ( allSelection, columnFilters, sortCriteria ) => {
    if( columnFilters && columnFilters.length > 0 ) {
        // Apply filtering on selection
        _.forEach( columnFilters, function( columnFilter ) {
            allSelection = _applyColumnFilter( columnFilter, allSelection );
        } );
    }
    // Apply sorting on filtered data
    if( sortCriteria && sortCriteria.length > 0 ) {
        const [ criteria ] = sortCriteria;
        const sortDirection = criteria.sortDirection;
        const sortColName = criteria.fieldName;
        if( sortDirection === 'ASC' ) {
            allSelection.sort( function( a, b ) {
                if( a.props[ sortColName ].value <= b.props[ sortColName ].value ) {
                    return -1;
                }
                return 1;
            } );
        } else if( sortDirection === 'DESC' ) {
            allSelection.sort( function( a, b ) {
                if( a.props[ sortColName ].value >= b.props[ sortColName ].value ) {
                    return -1;
                }
                return 1;
            } );
        }
    }
    return allSelection;
};

/**
* The function extracts incomplete family items from the response info and associates them with their respective module display
* strings for both cases, pip and non pip,
* generating a list of incomplete family items to display them in the table.
*
* @param {Object} responseInfo SOA response information
* @return {Array} A Promise that will be resolved with the requested data when the data is available.
*/
let _getIncompleteFamiliesList = ( responseInfo ) => {
    let incompleteFamiliesList = [];
    let treeData;
    if( responseInfo && responseInfo.configurationForProductHierarchy ) {
        //when we have a hierarchy we get the incompleteFamiliesList via the configurationForProductHierarchy
        let  hierarchyData = JSON.parse( responseInfo.configurationForProductHierarchy );
        let hierarchy = hierarchyData.configurationForProductHierarchy;
        treeData = hierarchyData.incompleteFamiliesTreeData;
        for( let module in hierarchy ) {
            if( !hierarchy[module].isComplete && hierarchy[module].incompleteFamilies ) {
                hierarchy[module].incompleteFamilies.forEach( uid => {
                    let treeItems = treeData[module];
                    let treeItem = treeItems.find( itm => itm.nodeUid === uid );
                    if ( treeItem ) {
                        const fam = {
                            ...treeItem,
                            module: hierarchy[module].moduleDisplayString,
                            props: {
                                family: {
                                    name: 'family',
                                    type: typeof treeItem.displayName,
                                    value: treeItem.displayName,
                                    uiValue: treeItem.displayName
                                },
                                module: {
                                    name: 'module',
                                    type: typeof hierarchy[module].moduleDisplayString,
                                    value: hierarchy[module].moduleDisplayString,
                                    uiValue: hierarchy[module].moduleDisplayString
                                }
                            }
                        };

                        incompleteFamiliesList.push( fam );
                    }
                } );
            }
        }
    } else if( responseInfo && responseInfo.incompleteFamiliesInfo ) {
        //when we don't have a hierarchy we get the incompleteFamiliesList directly
        treeData = JSON.parse( responseInfo.incompleteFamiliesInfo );
        treeData.incompleteFamilies.forEach( uid => {
            let treeItem = treeData.incompleteFamiliesTreeData.find( itm => itm.nodeUid === uid );
            const fam = {
                ...treeItem,
                module: {},
                props: {
                    family: {
                        name: 'family',
                        type: typeof treeItem.displayName,
                        value: treeItem.displayName,
                        uiValue: treeItem.displayName
                    }
                }
            };

            incompleteFamiliesList.push( fam );
        } );
    }
    return incompleteFamiliesList;
};

/**
 * This function return array of uids for getting vmos of those uids
 * @param {Object} selectedExpressionsFromResponse - selectedExpressionsFromResponse from the VCV3 soa call in All && guided mode
 * @param {Object} selectedType user or all selections possible
 * @param {Boolean} isStale - isStale flag so we can use fscContext in Guided mode for the latest selection
 * @returns {Array} array of seleted uids
 */
export let getSelectionUids = ( selectedExpressionsFromResponse, selectedType, isStale ) => {
    const fscContext = appCtxSvc.getCtx( pca0Constants.FSC_CONTEXT );
    let selectedExpressions = fscContext.selectedExpressions;
    // In guided mode we have use selected expression received from VCV3 SOA response
    // but we need the fscContext one in case the type selection is all so we do have a response but
    // there was a selection and now we are stale, in order to incorporate the latest selection
    // in the in User selectedType we always go for the fscContext
    if( fscContext.guidedMode && selectedExpressionsFromResponse  && selectedType && selectedType !== summarySelectionTypes.USER && !isStale ) {
        selectedExpressions = JSON.parse( selectedExpressionsFromResponse[0] );
    }
    const localSelections = exprGridSvc.getConfigExpressionMap( selectedExpressions );
    // Extract id's of feature and family from localSelections
    const featureUids = _.flatMap( localSelections, ( value ) => _.map( value, 'nodeUid' ) );
    const familyUids = _.flatMap( localSelections, ( value ) => _.map( value, 'family' ) );
    return _.compact( _.uniq( _.concat( featureUids, familyUids ) ) );
};


/**
 * Function to load table list data in data provider
 * @param {Object} tableProperties - data for selected uids
 * @param {Object} localSelections - currentSelections to use
 * @param {String} rootNodeModule - the display text for the root mode module
 * @returns {Array} allSelection to render table
 */
export let getSelectionSummaryListData = ( tableProperties, localSelections, rootNodeModule ) => {
    let allSelection = [];
    // If user in manual mode
    let vmoMap = new Map();
    if( tableProperties ) {
        const modelObjectArr = tableProperties.ServiceData.modelObjects;
        for( let item in modelObjectArr ) {
            const vmObj = viewModelObjectSvc.createViewModelObject( modelObjectArr[item] );
            vmoMap.set( vmObj.uid, vmObj );
        }
    }

    const fscContext = appCtxSvc.getCtx( pca0Constants.FSC_CONTEXT );
    let currentProductHierarchyDepth = _.get( fscContext, 'appliedSettings.configSettings.props.pca0ProductHierarchyDepth.dbValues' );

    // Update allSelection as per table requirement
    for( let item in localSelections ) {
        for( let index in localSelections[item] ) {
            let currItem = localSelections[item][index];
            // For freeform feature we dont have nodeUid so we create one and assign dummy vmo
            if( currItem.nodeUid === '' ) {
                currItem.nodeUid = pca0CommonUtils.prepareUniqueId( currItem.family, currItem.valueText );
            }
            const vmoExists = vmoMap.get( currItem.nodeUid );
            // Add props which are not available in current vmo
            if( currentProductHierarchyDepth && currentProductHierarchyDepth[0] !== '1'  ) {
                if ( !_.isEmpty( currItem.affectedNodes ) ) {
                    let itemWithModule = [];
                    currItem.affectedNodes.forEach( dataItem => {
                        itemWithModule.push( { ...currItem, module: dataItem.displayName } );
                    } );
                    itemWithModule.forEach( selected => {
                        //even if you have affected nodes they might have the module empty if they are free forms coming from the fscSelectionService
                        //in that case we'll still need to replace the empty path ( used for the root) with the root name
                        const updatedCurrentItem = _addSelectionAndPropsToFeature( selected, vmoExists, vmoMap, rootNodeModule );
                        allSelection.push( updatedCurrentItem );
                    } );
                } else {
                    //use the passed in configPerspective.props.cfg0ProductItems.uiValues root module display name
                    const updatedCurrentItem = _addSelectionAndPropsToFeature( currItem, vmoExists, vmoMap, rootNodeModule );
                    allSelection.push( updatedCurrentItem );
                }
            } else {
                const updatedCurrentItem = _addSelectionAndPropsToFeature( currItem, vmoExists, vmoMap );
                allSelection.push( updatedCurrentItem );
            }
        }
    }
    return allSelection;
};

/**
* This function is responsible for handling filtering and sorting of the data.
*
* @param {ObjectArray} allSelection all selections
* @param {ObjectArray} columnFilters column filters
* @param {Object} sortCriteria Sort criteria
* @param {Object} selectedType user or all selections possible
* @param {Boolean} isStale flag for staleness
* @return {ObjectArray}  filtered selections
*/
export let applySortAndFilterRows = ( allSelection, columnFilters, sortCriteria, selectedType, isStale ) => {
    let listBySelectedType = allSelection;
    //the passed in list can contain all the selections but if we are going for the user selection only, filter those first
    //the extracting function will deliver all the selected expressions found, regardless of the selectedType in the list

    //The requirement is to show only user data after there was an expand and we are in All followed by a new user selection,
    //but this is an aberation from the paradigm, because we are not reverting to what the rest of the system is saying as we do for guided mode,
    //So in order to not do all that, we'll add the knowledge here of the manualMode + stale
    //and if the allSelection is before the expand it will just work, if it's after expand we'll just filter it out
    const fscContext = appCtxSvc.getCtx( pca0Constants.FSC_CONTEXT );
    const isGuided = fscContext.guidedMode;
    if ( !isGuided && isStale && selectedType && selectedType === summarySelectionTypes.ALL ) {
        selectedType = summarySelectionTypes.USER;
    }
    if( selectedType ) {
        listBySelectedType = allSelection.filter( sel => _checkSelectionTypeForCurrent( selectedType, sel.selectionState ) );
    }

    return  _applySortAndFilterRowsInternal( listBySelectedType, columnFilters, sortCriteria );
};

/**
* The function populates the initial columns to be updated on the treeDataProvder
* column config of incomplete families table
*
* @return {Promise} A Promise that will be resolved with the requested data when the data is available.
*/
export let loadTreeColumns = ( ) => {
    const fscContext = appCtxSvc.getCtx( pca0Constants.FSC_CONTEXT );
    let currentProductHierarchyDepth = _.get( fscContext, 'appliedSettings.configSettings.props.pca0ProductHierarchyDepth.dbValues' );
    let deferred = awPromiseService.instance.defer();
    var awColumnInfos = [
        {
            name: 'selectionIcon',
            displayName: '',
            enableSorting: false,
            enableColumnHiding: false,
            isFilteringEnabled: false,
            minWidth: 50,
            width: 50
        },
        {
            name: 'family',
            displayName: localeCommonUtilsTextBundle.familyUpperCase,
            enableColumnHiding: false,
            minWidth: 100,
            width: 150
        },
        {
            name: 'object_name',
            displayName: localeTextBundle.feature,
            enableColumnHiding: false,
            minWidth: 100,
            width: 150
        },
        {
            name: 'typeOfSelection',
            displayName: localeTextBundle.typeOfSelection,
            enableColumnHiding: false,
            minWidth: 100,
            width: 150
        }
    ];
    if( currentProductHierarchyDepth && currentProductHierarchyDepth[0] !== '1' ) {
        awColumnInfos.push(
            {
                name: 'module',
                displayName: localeTextBundle.module,
                enableColumnHiding: false,
                minWidth: 100,
                width: 150
            } );
    }
    awColumnSvc.createColumnInfo( awColumnInfos );
    deferred.resolve( {
        columnConfig: {
            columns: awColumnInfos
        }
    } );
    return deferred.promise;
};

/**
* This function is responsible for getting incomplete families.
* @param {Object} tableData - SOA response of VCV3 for guided mode or nothing if we never filled it
* @param {Object} responseInfo - the response Info
* @return {Array} Incomplete families with props
*/
export let getIncompleteFamilies = ( tableData, responseInfo ) => {
    const fscContext = appCtxSvc.getCtx( pca0Constants.FSC_CONTEXT );
    const isGuided = fscContext.guidedMode;
    let familyList = [];
    let responseData;
    // get the incomplete families data depending on mode
    if( isGuided && !_.isUndefined( tableData ) ) {
        responseData = responseInfo;
    } else {
        responseData = fscContext.responseInfo;
    }
    // check the completeness status if it's not 'ValidAndInComplete' then return empty table
    if( !responseData?.criteriaStatus?.includes( 'ValidAndInComplete' ) ) {
        return familyList;
    }
    return _getIncompleteFamiliesList( responseData );
};


/**
* This function clears the InvalidFamilies from the ctx response so the selection summary dialog does not
* show stale info in manual mode
*/
export let clearInvalidFamiliesFromContext = () => {
    const fscContext = appCtxSvc.getCtx( pca0Constants.FSC_CONTEXT );
    if( _.get( fscContext, 'responseInfo.incompleteFamiliesInfo' ) ) {
        fscContext.responseInfo.incompleteFamiliesInfo = undefined;
        appCtxSvc.updateCtx( pca0Constants.FSC_CONTEXT, fscContext );
    }
};


/**
* This function is responsible for creating columns for incomplete families.
*
* @return {Object} containing initial columns for the incomplete families grid
*/
export let loadColumnsForIncompleteFamilies = ( ) => {
    const fscContext = appCtxSvc.getCtx( pca0Constants.FSC_CONTEXT );
    let currentProductHierarchyDepth = _.get( fscContext, 'appliedSettings.configSettings.props.pca0ProductHierarchyDepth.dbValues' );
    let awColumnInfos = [
        {
            name: 'family',
            displayName: localeCommonUtilsTextBundle.familyUpperCase,
            width: 300,
            enableColumnHiding: false
        }
    ];
    if( currentProductHierarchyDepth && currentProductHierarchyDepth[0] !== '1' ) {
        awColumnInfos.push(
            {
                name: 'module',
                displayName: localeTextBundle.module,
                enableColumnHiding: false,
                minWidth: 100,
                width: 150
            } );
    }
    return {
        columns: awColumnInfos
    };
};

/**
* This function sets the typeOfSelectionList selection to 'User'
* @param {Array} values - values of the list
* @param {Object} typeOfSelectionList - the vmo selected in the text box
* @return {Object} the changed vmo selected in the text box so it can reflect on the UI
*/
export let switchToUserSelections = ( values, typeOfSelectionList ) => {
    let userSelection = values.dbValues[0];
    let newTypeOfSelectionList = { ...typeOfSelectionList };
    newTypeOfSelectionList.displayName = userSelection.propDisplayValue;
    newTypeOfSelectionList.dbValue = userSelection.propInternalValue;
    newTypeOfSelectionList.dbValues = [ userSelection.propInternalValue ];
    newTypeOfSelectionList.dispValue = userSelection.propDisplayValue;
    newTypeOfSelectionList.displayValues = [ userSelection.propDisplayValue ];
    newTypeOfSelectionList.uiValue =  userSelection.propDisplayValue;
    newTypeOfSelectionList.uiValues =  [ userSelection.propDisplayValue ];
    return newTypeOfSelectionList;
};


/**
* This function is responsible for clearing the tableData we keep around to feed from in various scenarios. It is used
* for the requirement to clear the System Selections in the context of the requirements, but this is not what is meant by it,
* it is not just system selections, what it means is that we drop the data aquired previously for the dialog only
* and go back to what we have on ctx.
* via the SOA call and  filtering and sorting of the data.
* @return {Object}  resetting both tableData and responseInfo on ViewModel
*/
export let clearTableData = () => {
    return {
        tableData: undefined,
        responseInfo: undefined,
        localSelections: undefined
    };
};

/**
* This function gets the localSelections which are extracted to be cached on the view model so they can
* get manipulated, i.e. the system selections removed from them
* @param {Array} tableData - the table data
* @return {Object} localSelections
*/
export let getTableData = ( tableData ) => {
    const fscContext = appCtxSvc.getCtx( pca0Constants.FSC_CONTEXT );
    const isGuided = fscContext.guidedMode;
    let newTableData = fscContext.selectedExpressions;
    if( isGuided && !_.isUndefined( tableData ) ) {
        newTableData = tableData;
    }

    // you must clone deep so we don't override the config map with vmo objects!
    return _.cloneDeep( exprGridSvc.getConfigExpressionMap( newTableData ) );
};

/**
* This function returns the dirty flag for selection summary dialog.
* @param {Object} fscState - fscState
* @return {Boolean} isStale value
*/
export let initDirtyFlag = ( fscState ) => {
    const fscStateValue = fscState.getValue();
    // Determine staleness based on different conditions
    let isStale = false;
    if ( fscStateValue.completenessStatus ) {
        // When completenessStatus chip is present, staleness is decided based on isCompletenessStatusChipEnabled property
        isStale = !fscStateValue.isCompletenessStatusChipEnabled;
    } else {
        // When completenessStatus chip is not present(in the case of loaded svr and resetView),Staleness determined by variantRuleDirty flag
        isStale = fscStateValue.variantRuleDirty;
    }
    return isStale;
};

/**
 * Get the property policy for the SOA getTableViewModelProperties
 * @returns {Object} The property policy
 */
export const getPolicyForTableViewModelProperties = ( ) => {
    return pca0PropertyPolicyService.getPropertyPolicyForInputSOA( 'getTableViewModelProperties' );
};

export default exports = {
    getSelectionUids,
    getSelectionSummaryListData,
    applySortAndFilterRows,
    loadTreeColumns,
    getIncompleteFamilies,
    clearInvalidFamiliesFromContext,
    loadColumnsForIncompleteFamilies,
    switchToUserSelections,
    clearTableData,
    getTableData,
    initDirtyFlag,
    getPolicyForTableViewModelProperties
};
