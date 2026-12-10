// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/fgf0PartitionHierarchyPopupService
*/
import app from 'app';
import eventBus from 'js/eventBus';
import _ from 'lodash';
import soaService from 'soa/kernel/soaService';
import occmgmtGetSvc from 'js/aceGetService';
import occmgmtUtils from 'js/occmgmtUtils';
import aceViewModelTreeNodeCreateService from 'js/aceViewModelTreeNodeCreateService';
import cdm from 'soa/kernel/clientDataModel';
import AwPromiseService from 'js/awPromiseService';
import awTableTreeSvc from 'js/splmTablePublishedTreeService';
import appCtxSvc from 'js/appCtxService';
import localeSvc from 'js/localeService';
import messagingSvc from 'js/messagingService';
import tcVmoService from 'js/tcViewModelObjectService';
import viewModelObjectSvc from 'js/viewModelObjectService';
import validationService from 'js/filterRecipeValidationService';
import messagingService from 'js/messagingService';
import _localeSvc from 'js/localeService';
import subsetPanelUtils from 'js/subsetPanelUtils';

var exports = {};


export let showConfirmationMessageForUnsavedChanges = function( data, isSubset, viewKey, rootElement, currentState, productContextInfo ) {
    if (  data.unSelectedPartitions && data.unSelectedPartitions.length > 0  ||  data.newlySelectedPartitions && data.newlySelectedPartitions.length > 0  ) {
        let message = '';
        var resource = app.getBaseUrlPath() + '/i18n/Occmgmt4GFMessages';
        var localTextBundle = _localeSvc.getLoadedText( resource );
        message = localTextBundle.unSavedChangesConfirmation;
        message = message.replace( '{0}', rootElement.props.awb0UnderlyingObject.uiValues[0] );

        var discardString = localTextBundle.discard;
        var recipeButtonString;
        if( isSubset ) {
            recipeButtonString = localTextBundle.updateRecipeButtonTitle;
        } else {
            recipeButtonString = localTextBundle.filterButtonTitle;
        }
        var buttons = [ {
            addClass: 'btn btn-notify',
            text: discardString,
            onClick: function( $noty ) {
                $noty.close();
                data.newlySelectedPartitions = [];
                data.unSelectedPartitions = [];
                eventBus.publish( 'Fgf0PartitionHierarchyPopup.closePopup' );
            }
        },
        {
            addClass: 'btn btn-notify',
            text: recipeButtonString,
            onClick: function( $noty ) {
                $noty.close();
                if( isSubset ) {
                    saveUpdatedPartitionRecipeWithoutPWARefresh( data, viewKey, rootElement, currentState, productContextInfo );
                } else {
                    saveUpdatedPartitionRecipeWithPWARefresh( data, viewKey, rootElement, currentState, productContextInfo );
                }
                eventBus.publish( 'Fgf0PartitionHierarchyPopup.closePopup' );
            }
        }
        ];
        messagingService.showWarning( message, buttons );
    } else {
        // Close the Popup without any warning message as there are no pending changes.
        eventBus.publish( 'Fgf0PartitionHierarchyPopup.closePopup' );
    }
};

/**
 * When a partition is selected/un-selected, the partition is added to the Newly Selected List or UnSelected list respectively.
 *
 * @param {Object} data - Input data object from the view model
 * @param {Object} eventMap - Data from Event
 */
export let onPartitionSelection = function( data, eventMap ) {
    if( eventMap ) {
        let eventData = eventMap[ 'partitionHierarchyTreeTable.gridSelection' ];
        if( !eventData || !eventData.selectedObjects ) {
            return;
        }
        let selection = {
            newlySelectedPartitions: [],
            prevSelectedPartitionsInSearchView: [],
            prevSelectedPartitionsInTreeView:[],
            unSelectedPartitions: []
        };
        let curSelections = eventData.selectedObjects;
        let prevSelections = [];


        if ( data.state === 'search' ) {
            prevSelections = data.prevSelectedPartitionsInSearchView;
        } else{
            prevSelections = data.prevSelectedPartitionsInTreeView;
        }

        if( data.newlySelectedPartitions.length > 0 ) {
            selection.newlySelectedPartitions = data.newlySelectedPartitions;
        }

        if( data.unSelectedPartitions.length ) {
            selection.unSelectedPartitions = data.unSelectedPartitions;
        }

        // Selecting new partitions case
        // Check if the newly selection are in conflicting with un-selected partitions
        if ( curSelections.length > prevSelections.length ) {
            // Selected a single partition or multiple paritions based on shif key.
            for( let i = 0; i < curSelections.length; i++ ) {
                // First check if the selected partition is in the unSelectedPartitions list ( unselect, select same partition scenario),
                // If present, then remove the partition from the unSelectedPartitions list.
                // If not present, then add the partition to the newlySelectedPartitions list
                let unSelectedPartitions = data.unSelectedPartitions;
                let selectedPartitionsInUnSelectedList = _.remove( unSelectedPartitions, function( selectedPartition ) {
                    return getPartitionUIDFromNode( selectedPartition ) === getPartitionUIDFromNode( curSelections[i] );
                } );

                // if it is not available in unSelectedPartitions
                if ( selectedPartitionsInUnSelectedList && selectedPartitionsInUnSelectedList.length === 0  ) {
                    // if partition is in recipe dont add in newlySelectedPartitions
                    let checkPartitionIsInPrevSelected = _.filter( prevSelections, function( prevSelection ) {
                        return getPartitionUIDFromNode( curSelections[i] ) === getPartitionUIDFromNode( prevSelection );
                    } );

                    if( checkPartitionIsInPrevSelected.length !== 0 ) {
                        continue;
                    }

                    // Partition not present in unSelectedPartition list;
                    // Add the partition to the newlySelectedPartitions list, only if it is not present
                    if ( data.newlySelectedPartitions.length > 0 ) {
                        var partitionAlreadyInSelectedList = _.filter( data.newlySelectedPartitions, function( selectedPartition ) {
                            return getPartitionUIDFromNode( selectedPartition ) === getPartitionUIDFromNode( curSelections[i] );
                        } );
                        // Add to selectedPartitionsList if the partition is not in the list
                        if (  partitionAlreadyInSelectedList &&  partitionAlreadyInSelectedList.length === 0 ) {
                            selection.newlySelectedPartitions.push( curSelections[i] );
                        }
                    }
                    // add selected partition to newlySelectedPartitions
                    else {
                        selection.newlySelectedPartitions = [ curSelections[i] ];
                    }
                }
            }
        }
        // Check if any of the previous selected partions are un-checked
        // Un-selection is always with respect to single node. Framework dont support multiple un-selections
        else {
            for ( let i = 0; i < prevSelections.length; i++ ) {
                // Check if each before selection is present in the current selections
                let partitionInCurrentSelections = _.filter( curSelections, function( curSelection ) {
                    return curSelection === prevSelections[i];
                } );
                // if partition is not present in current selection. That means it is unselected
                // remove from the newlySelectedPartitions if exists and continue for next element
                if ( partitionInCurrentSelections && partitionInCurrentSelections.length === 0 ) {
                    // 1. Partition needs to be removed from newlySelectedPartitions list ( select, unselect a new partition use case) or
                    if ( data.newlySelectedPartitions.length > 0 ) {
                        let deletedPartitionsInNewlySelectedList = _.remove( data.newlySelectedPartitions, function( newlySelectedPartition ) {
                            return getPartitionUIDFromNode( newlySelectedPartition ) === getPartitionUIDFromNode( prevSelections[i] );
                        } );
                        if( deletedPartitionsInNewlySelectedList ) {
                            continue;
                        }
                    }

                    // 2. Add the partition to the unselected list ( Unselected an existing partition in recipe )
                    // if not there in newlySelectedList and unselectedlist
                    if ( data.unSelectedPartitions.length > 0 ) {
                        // Check if the partition is already present in the un-selected list before adding to the list
                        let partitionInList = _.filter( data.unSelectedPartitions, function( unSelectedPartition ) {
                            return getPartitionUIDFromNode( unSelectedPartition ) === getPartitionUIDFromNode( prevSelections[i] );
                        } );
                        // if it is not in un-selectedpartitions add to it
                        if( partitionInList && partitionInList.length === 0 ) {
                            selection.unSelectedPartitions.push( prevSelections[i] );
                        }
                    } else {
                        selection.unSelectedPartitions = [ prevSelections[i] ];
                    }
                }
            }
        }
        // Save current selections as previous selections
        if ( data.state === 'search' ) {
            selection.prevSelectedPartitionsInSearchView = curSelections;
        } else{
            selection.prevSelectedPartitionsInTreeView = curSelections;
        }
        return {
            newlySelectedPartitions: selection.newlySelectedPartitions,
            prevSelectedPartitionsInSearchView:  selection.prevSelectedPartitionsInSearchView,
            prevSelectedPartitionsInTreeView: selection.prevSelectedPartitionsInTreeView,
            unSelectedPartitions:    selection.unSelectedPartitions
        };
    }
};

/**
 * Get the partition UID from the View Model Node provided.
 *
 * @param {Object} vmNode - View Model Tree Node
 */
export let getPartitionUIDFromNode = function( vmNode ) {
    // Get the Partition UID from vmNode
    let partitionUID = undefined;
    if ( !vmNode.id ) {
        partitionUID = vmNode.uid;
    } else {
        var clientObject = cdm.getObject( vmNode.id );
        if ( clientObject ) {
            partitionUID = clientObject.props.awb0UnderlyingObject.dbValues[0];
        }
    }
    return partitionUID;
};


/**
 * Loops through the tree nodes to find out which partitions are in the recipe already and marks those nodes as checked.
 *
 * @param {Object} data - Input data object from the view model
 */
let checkPartitionsInRecipe = function( data, viewKey, partitionScheme  ) {
    let vmNodes;
    let contextKey = viewKey;
    let schemeDisplayName = partitionScheme.displayName;

    if ( data.state.dbValue === 'load' ) {
        vmNodes = data.dataProviders.partitionDataProvider.viewModelCollection.loadedVMObjects;
    } else {
        vmNodes = data.searchVMNodes;
    }

    for( let i = 0; i < vmNodes.length; i++ ) {
        // For each Tree Node,get the partition UID and see if that Partition is in the recipe/ newly selected list/ unselected list.
        let vmNode = vmNodes[i];
        let isPartitionSelected = false;
        // Get the Partition UID from vmNode
        let partitionUID = getPartitionUIDFromNode( vmNode );

        if ( partitionUID ) {
            let operatorType =  appCtxSvc.getCtx( contextKey + '.recipeOperator' );
            let recipeTerms = data.recipe;  //appCtxSvc.getCtx( contextKey + '.recipe' );
            let partitionInRecipe = undefined;
            vmNode.selected = false;

            // Loop through the recipe terms to see if this particular VMNode (Partition) is in the recipe.
            // If yes, then select the checkbox
            for( let j = 0; j < recipeTerms.length; j++ ) {
                let recipeTerm = recipeTerms[j];
                if ( recipeTerm.criteriaType === 'Partition' && recipeTerm.criteriaDisplayValue.includes( schemeDisplayName ) && recipeTerm.criteriaOperatorType === operatorType ) {
                    // Check if recipeTerm.criteriaValues has partitionUID. If yes, check the checkbox on the corresponding VMNode.
                    let criteriaValues = recipeTerm.criteriaValues;
                    partitionInRecipe = _.filter( criteriaValues, function( criteriaValue ) {
                        return criteriaValue === partitionUID;
                    } );
                    // If partition is in the list of criteria values, then check the partition.
                    if ( partitionInRecipe && partitionInRecipe.length > 0 ) {
                        vmNode.selected = true;
                        isPartitionSelected = true;
                        data.dataProviders.partitionDataProvider.selectionModel.addToSelection( vmNode );
                        break;
                    }
                }
            }

            // Loop through the unSelected list and unselect them.
            let unSelectedNodes = data.unSelectedPartitions;
            if ( unSelectedNodes && unSelectedNodes.length > 0 ) {
                let partitionInUnSelectedNodes = _.filter( unSelectedNodes, function( unSelectedNode ) {
                    return partitionUID === getPartitionUIDFromNode( unSelectedNode );
                } );
                if ( partitionInUnSelectedNodes && partitionInUnSelectedNodes.length > 0 ) {
                    // Partition in Unselected list; so unselect this partition.
                    vmNode.selected = false;
                    data.dataProviders.partitionDataProvider.selectionModel.removeFromSelection( vmNode );
                }
            }

            // Loop through the Newly selected list and select them
            let selectedNodes = data.newlySelectedPartitions;
            if ( selectedNodes && selectedNodes.length > 0 ) {
                let partitionInSelectedNodes = _.filter( selectedNodes, function( selectedNode ) {
                    return partitionUID === getPartitionUIDFromNode( selectedNode );
                } );
                if ( partitionInSelectedNodes && partitionInSelectedNodes.length > 0 ) {
                    // Partition in Unselected list; so unselect this partition.
                    vmNode.selected = true;
                    isPartitionSelected = true;
                    data.dataProviders.partitionDataProvider.selectionModel.addToSelection( vmNode );
                }
            }

            // unselect all the remaning nodes.
            if ( isPartitionSelected === false ) {
                data.dataProviders.partitionDataProvider.selectionModel.removeFromSelection( vmNode );
            }
        }
    }
    var selectedObj = data.dataProviders.partitionDataProvider.selectionModel.getSelection();
    data.dispatch( { path: 'data.selectedPartitions', value: selectedObj } );
};

/**
 * The Action method for the Tree Data Provider. If there is a search string in the search box,
 * then the list of Partitions are obtained using SOA findMatchingFilters2. Otherwise it would
 * get the Partitions using getOccurrences3 SOA.
 * *
 * @param {Object} data - Input data object from the view model
 * @param {Object} partitionSchemeObject - Partition Scheme for which Popup is opened
 * @param {Object} recipe - current recipe of subset
 * @returns {Object} Tree Load Result.
 */
export let getPartitionHierarchy = function( data, partitionSchemeObject, recipe, rootElement, topElement, productContextInfo ) {
    data.partitionSchemeObject = partitionSchemeObject;
    data.recipe = recipe;
    let occurrenceScheme = {
        type : 'unKnownType',
        uid : 'AAAAAAAAAAAAAA'
    };

    if( data.searchBox && data.searchBox !== undefined && data.searchBox.dbValue === '' ) {
        // If the state is Search, this means search was performed before and hence we need to clean up the variables.
        // Mode switched from 'Search' to 'Load' tree.
        if ( data.state.dbValue === 'search' ) {
            // Reset variables
            data.searchVMNodes = [];

            data.prevSelectedPartitionsInSearchView = [];
            data.prevSelectedPartitionsInTreeView = [];
        }

        // Call getOccurrences3 SOA to get the initial list of Partitions.
        const requestPref = {
            displayMode: [ 'Tree' ],
            showPartitionHierarchy: [ 'true', data.partitionSchemeObject.internalName ]
        };

        let soaInput = occmgmtGetSvc.getDefaultSoaInput();
        let inputData = soaInput.inputData;
        inputData.config.productContext = getProductContext( data );
        inputData.config.occurrenceScheme = occurrenceScheme;
        inputData.requestPref = requestPref;
        if( rootElement === undefined ) {
            inputData.product = occmgmtUtils.getObject( topElement.props.awb0UnderlyingObject.dbValues[0] );
        }else{
            inputData.product = occmgmtUtils.getObject( rootElement.props.awb0UnderlyingObject.dbValues[0] );
        }
        inputData.parentElement = getParentUid( data );

        return soaService.postUnchecked( 'Internal-ActiveWorkspaceBom-2019-12-OccurrenceManagement', 'getOccurrences3', soaInput ).then(
            function( response ) {
                var treeLoadResult = buildTree( response, data );
                var productContext = assignProductContext( response );
                var vmNodes = treeLoadResult.childNodes;
                return { treeLoadResult, productContext, vmNodes };
            } );
    }

    // If the state is load, this means load was performed before and hence we need to clean up the variables.
    // Mode switched from Load to Search tree.
    if ( data.state.dbValue === 'load' ) {
        // Reset variables
        data.vmNodes = [];

        data.prevSelectedPartitionsInSearchView = [];
        data.prevSelectedPartitionsInTreeView = [];
    }

    // Call findMatchingFilters2 SOA to get the list of Partitions based on the search string.
    let searchSoaInput = {
        input: [ {
            appliedCriteria: [],
            productInfo: {
                type: 'Awb0ProductContextInfo',
                uid: productContextInfo.uid
            },
            searchCriteria: {
                categoryInternalName: data.partitionSchemeObject.internalName,
                categoryType: data.partitionSchemeObject.categoryType,
                searchString: data.searchBox.dbValue,
                endIndex: 0,
                pageSize: 100
            }
        } ]
    };

    return soaService.postUnchecked( 'Internal-ActiveWorkspaceBom-2019-12-OccurrenceManagement', 'findMatchingFilters2', searchSoaInput ).then(
        function( response ) {
            var treeLoadResult = buildSearchResults( response, data );
            var productContext = assignProductContext( response );
            return { treeLoadResult, productContext };
        } );
};

/**
 * This method is called when user clicks on UpdateRecipe button in the popup dialog.
 * This method gets all the newly selected partitions in the Tree and adds new recipe terms.
 * *
 * @param {Object} data - Input data object from the view model
 */

function processPartitionAndUpdateRecipe( data, viewKey, productContextInfo ) {
    let updatedRecipe = undefined;
    let contextKey = viewKey;
    let selPartitionTreeNodes = data.newlySelectedPartitions;
    let unSelectedPartitionTreeNodes = data.unSelectedPartitions;
    let recipeChanged = false;

    let selPartitionTreeNodesLength = undefined;
    let unSelectedPartitionTreeNodesLength = undefined;

    if ( selPartitionTreeNodes ) {
        selPartitionTreeNodesLength = selPartitionTreeNodes.length;
    }

    if ( unSelectedPartitionTreeNodes ) {
        unSelectedPartitionTreeNodesLength = unSelectedPartitionTreeNodes.length;
    }

    // Add newly selected partitions to the recipe.
    if ( selPartitionTreeNodes && selPartitionTreeNodes.length > 0 ) {
        var appliedFilters = createPartitionInputFilters( selPartitionTreeNodes, data.subPanelContext.partitionScheme );
        // update partial ctx with applied filters
        if( appliedFilters ) {
            recipeChanged = true;
        }
    }

    // Remove un-selected partitions from the recipe
    if ( unSelectedPartitionTreeNodes && unSelectedPartitionTreeNodes.length > 0 ) {
        _.forEach( unSelectedPartitionTreeNodes, function( unSelectedPartitionTreeNode ) {
            var recipeTerms = data.recipe;
            let operatorType = appCtxSvc.ctx[ contextKey ].recipeOperator;

            // Build the parameters
            let partitionUID = getPartitionUIDFromNode( unSelectedPartitionTreeNode );
            let recipeTermOfPartition = undefined;
            let indexOfPartition = -1;
            let indexOfSubCriteria;

            // Loop through the recipe terms to get the recipe term and the index where this Partition is.
            if ( partitionUID ) {
                for( var j = 0; j < recipeTerms.length; j++ ) {
                    var recipeTerm = recipeTerms[j];
                    if ( recipeTerm.criteriaType === 'Partition' && recipeTerm.criteriaDisplayValue.includes( unSelectedPartitionTreeNode.displayName ) && recipeTerm.criteriaOperatorType === operatorType ) {
                        // Check if recipeTerm.criteriaValues has partitionUID. If yes, check the checkbox on the corresponding VMNode.
                        var criteriaValues = recipeTerm.criteriaValues;
                        for ( let k = 0; k < criteriaValues.length; k++ ) {
                            if ( criteriaValues[k] === partitionUID ) {
                                // Get the recipe term and the index of the unselected partition.
                                recipeTermOfPartition = recipeTerm;
                                indexOfPartition = j;
                                indexOfSubCriteria = k;
                                break;
                            }
                        }
                    }
                }
            }


            // Update the recipe (remove the partition from recipe term)
            if ( recipeTermOfPartition.criteriaValues.length > 2 ) {
                updatedRecipe = subsetPanelUtils.update4GRecipeCriteriaList( recipeTerms,
                    recipeTermOfPartition, indexOfPartition, unSelectedPartitionTreeNode.displayName, indexOfSubCriteria );
                updatedRecipe = updatedRecipe.updatedRecipes;
            } else {
                updatedRecipe = subsetPanelUtils.update4GRecipeCriteriaList( recipeTerms,
                    recipeTermOfPartition, indexOfPartition, undefined );
                updatedRecipe = updatedRecipe.updatedRecipes;
                // setting recipe empty when unselecting all previous selected partition and adding newlySelectedPartitions
                if( updatedRecipe && updatedRecipe[0].criteriaOperatorType === 'Clear' && data.newlySelectedPartitions.length ) {
                    updatedRecipe = [];
                }
            }

            // Populate category search criteria in requestpref
            if( appCtxSvc.getCtx( contextKey + '.categorysearchcriteria' ) ) {
                contextKey.requestPref.categorysearchcriteria = appCtxSvc
                    .getCtx( contextKey + '.categorysearchcriteria' );
            }

            recipeChanged = true;
        } );
    }

    return [ recipeChanged, appliedFilters, updatedRecipe ];
}

export let saveUpdatedPartitionRecipeWithoutPWARefresh = function( data, viewKey, productContextInfo, searchState, updateAtomicData ) {
    let [ recipeChanged, appliedFilters, updatedRecipe ]  = processPartitionAndUpdateRecipe( data, viewKey, productContextInfo );

    let updateSearchStateAtomicData = updateAtomicData.searchState;
    updateSearchStateAtomicData( { ...searchState, searchInProgress: true } );

    if ( recipeChanged ) {
        // Fire Event so that Subset Panel handles the recipe update as this dialog do not have access to occContext as part of props to make any updates.
        // (Popup dialog is not a child in the hierarchy to access occContext)
        const eventData = {
            appliedFilters: appliedFilters,
            updatedRecipe: updatedRecipe
        };
        eventBus.publish( 'saveUpdatedPartitionRecipeWithoutPWARefresh', eventData );
    }
};

export let saveUpdatedPartitionRecipeWithPWARefresh = function( data, viewKey, productContextInfo, searchState, updateAtomicData ) {
    let [ recipeChanged, appliedFilters, updatedRecipe ] = processPartitionAndUpdateRecipe( data, viewKey, productContextInfo );

    let updateSearchStateAtomicData = updateAtomicData.searchState;
    updateSearchStateAtomicData( { ...searchState, searchInProgress: true } );


    if( recipeChanged ) {
        // Fire Event so that Subset Panel handles the recipe update as this dialog do not have access to occContext as part of props to make any updates.
        // (Popup dialog is not a child in the hierarchy to access occContext)
        const eventData = {
            appliedFilters: appliedFilters,
            updatedRecipe: updatedRecipe
        };
        eventBus.publish( 'saveUpdatedPartitionRecipeWithPWARefresh', eventData );
    }
};

export let updatePartitionData = function( data, viewKey ) {
    // After the recipe is updated, reset the variables.
    let contextKey = viewKey;
    var newlySelectedPartitions = [];
    var unSelectedPartitions = [];
    var recipe = data.recipe;

    if( recipe.length === 1 && appCtxSvc.ctx[ contextKey ].recipeOperator !== recipe[recipe.length - 1].criteriaOperatorType ) {
        appCtxSvc.ctx[ contextKey ].recipeOperator = recipe[recipe.length - 1].criteriaOperatorType;
        eventBus.publish( 'partitionHierarchyPopup.operatorModified' );
    }
    return { recipe, newlySelectedPartitions, unSelectedPartitions };
};

/**
 * Creates Partition Input filters that need to be set on the context.
 * *
 * @param {Object} selectedObjects - Newly Selected Partitions in the Tree
 * @param {Object} partitionSchemeObject - Partition Scheme for which Popup is opened
 * @returns {Object} Applied filters that need to be set on the context.
 */
let createPartitionInputFilters = function( selectedObjects, partitionSchemeObject ) {
    var appliedFilters;
    var searchFilterCategories;
    var searchFilterMap;
    var categoryExist = false;

    // For each selected object, get the uid as the filter.stringValue
    for( var i = 0; i < selectedObjects.length; i++ ) {
        var selObject = selectedObjects[i];
        var filter = getFilterObject( selObject );

        if( appliedFilters && appliedFilters.filterCategories ) {
            searchFilterCategories = appliedFilters.filterCategories[0];
            if( searchFilterCategories ) {
                categoryExist = true;
                searchFilterMap = appliedFilters.filterMap[searchFilterCategories.internalName];

                var filterValueApplied = _.filter( searchFilterMap, function( filterValue ) {
                    return filterValue.stringValue === filter.stringValue;
                } );

                if( filterValueApplied && filterValueApplied.length > 0 ) {      //Filter value is applied, so now remove it
                    _.remove( searchFilterMap, function( filterValue ) {
                        return filterValue.stringValue === filter.stringValue;
                    } );

                    //After removing filter value if searchFilterMap is empty then remove the category and filter values from applied filer
                    if( searchFilterMap.length === 0 ) {
                        delete appliedFilters.filterMap[searchFilterCategories.internalName];
                        _.remove( appliedFilters.filterCategories, function( tempCat ) {
                            return tempCat.internalName === searchFilterCategories.internalName;
                        } );

                        //After removing the filterCategory and filterMap entries if appliedFilter is empty then delete the same
                        if( appliedFilters.filterCategories.length === 0 ) {
                            delete appliedFilters.filterMap;
                            delete appliedFilters.filterCategories;
                        }
                    }
                    return;
                }
            }
        }

        if( !categoryExist ) {
            //set the search filter category.
            searchFilterCategories = createSearchFilterCategoryForSOA( partitionSchemeObject );
        }
        //set the filter values Map for this category.
        var searchFilterMapObj = createSearchFilterMapForSOA( filter );

        if( !categoryExist ) {
            if( appliedFilters && appliedFilters.filterCategories ) {
                appliedFilters.filterCategories.push( searchFilterCategories );
                appliedFilters.filterMap[searchFilterCategories.internalName] = [ searchFilterMapObj ];
            } else{
                var filterMap = {};
                filterMap[searchFilterCategories.internalName] = [ searchFilterMapObj ];

                appliedFilters = {
                    filterCategories: [ searchFilterCategories ],
                    filterMap: filterMap
                };
            }
        }else{
            searchFilterMap.push( searchFilterMapObj );
        }
    }
    return appliedFilters;
};

/**
 * This function will create a structure for holding SOA input for given partition scheme.
 *
 * @param {Object} partitionSchemeObject - Partition Scheme for which Popup is opened.
 * @return {object} - Search filter category object which holds SOA input.
 */
var createSearchFilterCategoryForSOA = function( partitionSchemeObject ) {
    var searchFilterCategory = {};
    searchFilterCategory.categoryType = 'Partition';
    searchFilterCategory.defaultFilterValueDisplayCount = 5;
    searchFilterCategory.displayName = partitionSchemeObject.displayName;
    searchFilterCategory.editable = true;
    searchFilterCategory.internalName = partitionSchemeObject.internalName;
    searchFilterCategory.isHierarchical = false;
    searchFilterCategory.isMultiSelect = false;
    searchFilterCategory.quickSearchable = false;
    return searchFilterCategory;
};

/**
 * This function will create a structure for holding SOA input filter map for given filter value.
 *
 * @param {Object} filter - filter value object.
 * @return {object} - Search filter map object which holds SOA input.
 */
var createSearchFilterMapForSOA = function( filter ) {
    var searchFilterMap = {};
    searchFilterMap.count = filter.count;
    searchFilterMap.endDateValue = filter.endDateValue;
    searchFilterMap.endNumericValue = filter.endNumericValue;
    searchFilterMap.hasChildren = false;
    searchFilterMap.searchFilterType = 'Partition';
    searchFilterMap.selected = true;
    searchFilterMap.startDateValue = filter.startDateValue;
    searchFilterMap.startEndRange = '';
    searchFilterMap.startNumericValue = filter.startNumericValue;
    searchFilterMap.stringDisplayValue = 'dummy';
    searchFilterMap.stringValue = filter.stringValue;
    return searchFilterMap;
};

/**
 * This function will create a filter object for the selected partition object.
 *
 * @param {Object} selObject - Partition Object.
 * @return {object} - Filter Object which holds SOA input.
 */
export let getFilterObject = function( selObject ) {
    var filter = {};

    if ( !selObject.id ) {
        filter.stringValue = selObject.uid;
    } else {
        var clientObject = cdm.getObject( selObject.id );
        filter.stringValue = clientObject.props.awb0UnderlyingObject.dbValues[0];
    }
    filter.count = 0;
    filter.endDateValue = '0001-01-01T00:00:00';
    filter.endNumericValue = 0;
    filter.hasChildren = false;
    filter.searchFilterType = 'Partition';
    filter.selected = true;
    filter.startDateValue = '0001-01-01T00:00:00';
    filter.startEndRange = '';
    filter.stringDisplayValue = 'dummy';
    filter.startNumericValue = 0;

    return filter;
};


/**
 * Load the column configuration
 *
 * @param {Object} dataprovider - the data provider
 * @param {Object} data - the data
 */
export let loadColumns = function( dataprovider, data ) {
    var colInfos = [ {
        name: 'object_name',
        typeName: 'Ptn0Design',
        displayName: data.i18n.name,
        maxWidth: 400,
        minWidth: 150,
        width: 250,
        isTreeNavigation : true
    } ];

    dataprovider.columnConfig = {
        columns: colInfos
    };
};

/**
 * This function will Load the tree table properties.
 *
 @param {PropertyLoadRequestArray} propertyLoadRequests - An array of PropertyLoadRequest objects this action
 *            function is invoked from. The object is usually the result of processing the 'inputData' property
 *            of a DeclAction based on data from the current DeclViewModel on the $scope) . The 'pageSize'
 *            properties on this object is used (if defined).
 * @returns {Promise} promise
 */
export let loadTreeTableProperties = function( propertyLoadInput ) {
    if( propertyLoadInput ) {
        return exports.loadProperties( propertyLoadInput );
    }

    return AwPromiseService.instance.reject( 'Missing PropertyLoadInput parameter' );
};

/**
 * Loads properties based on the client scope URI.
 * @param {*} propertyLoadInput - An object that contains the requests for what properties to load.
 * @returns{Object} propertyLoadResult property load result
 */
export let loadProperties = function( propertyLoadInput ) {
    var allChildNodes = [];

    var propertyLoadContext = {
        clientName: 'AWClient',
        clientScopeURI: 'Fgf0PartitionHierarchyCols_2',
        typesForArrange: [ ]
    };

    _.forEach( propertyLoadInput.propertyLoadRequests, function( propertyLoadRequest ) {
        _.forEach( propertyLoadRequest.childNodes, function( childNode ) {
            if( !childNode.props ) {
                childNode.props = {};
            }

            if ( childNode.displayName !== 'top' ) {
                allChildNodes.push( childNode );
            }
        } );
    } );

    var propertyLoadResult = awTableTreeSvc.createPropertyLoadResult( allChildNodes );

    return tcVmoService.getTableViewModelProperties( allChildNodes, propertyLoadContext ).then(
        function( response ) {
            _.forEach( allChildNodes, function( childNode ) {
                var vmo = viewModelObjectSvc.constructViewModelObjectFromModelObject( cdm
                    .getObject( childNode.id ), 'EDIT' );
                _.forEach( vmo.props, function( vmProp ) {
                    childNode.props[ vmProp.propertyName ] = vmProp;
                } );
            } );
            if( response ) {
                propertyLoadResult.columnConfig = response.output.columnConfig;
            }

            return {
                propertyLoadResult: propertyLoadResult
            };
        } );
};


/**
 * Get Parent UID.
 *
 * @param {Object} data - Input data object from the view model.
 * @return {object} - Parent UID.
 */
export function getParentUid( data ) {
    var parentElementUid;
    if ( data.treeLoadInput.parentNode.uid === 'top' ) {
        parentElementUid = '';
    } else{
        parentElementUid = data.treeLoadInput.parentNode.uid;
    }
    return parentElementUid;
}

/**
 * Get Product Context.
 *
 * @param {Object} data - Input data object from the view model.
 * @return {object} - Product Context.
 */
export function getProductContext( data ) {
    let productContext = {
        type : 'unKnownType',
        uid : 'AAAAAAAAAAAAAA'
    };

    if ( data.treeLoadInput.parentNode.uid !== 'top' ) {
        productContext.type = data.data.productContext.type;
        productContext.uid = data.data.productContext.uid;
    }
    return productContext;
}

/**
 * Build Tree based on the Search Results SOA Response.
 * @param {Object} response getOccurrences3 SOA Response
 * @param {Object} data  - Input data object from the view model.
 * @return {Object} - Tree Structure that includes Parent-Children View Model Tree Nodes.
 */
export function buildSearchResults( response, data ) {
    const searchFilterMap = response.filterOut[0].searchFilterMap;
    var matchedFilters = searchFilterMap[ data.partitionSchemeObject.internalName ];
    var newVMNodes = [];

    _.forEach( matchedFilters, function( filter ) {
        var vmNode = {
            displayName: filter.stringDisplayValue,
            uid: filter.stringValue,
            isLeaf: true,
            levelNdx: 0
        };
        newVMNodes.push( vmNode );
    } );

    var searchVMNodes = newVMNodes;

    //need to set is it a search or normal load method
    data.dispatch( { path: 'data.state.dbValue', value: 'search' } );


    return {
        parentNode: data.treeLoadInput.parentNode,
        childNodes: newVMNodes,
        totalChildCount: newVMNodes.length,
        startChildNdx: 0,
        searchVMNodes: searchVMNodes
    };
}

export function assignProductContext( response ) {
    return response.rootProductContext;
}

/**
 * Build Tree based on the getOccurrences3 SOA Response.
 * @param {Object} response SOA Response
 * @param {Object} data  - Input data object from the view model.
 * @return {Object} - Tree Structure
 */
export function buildTree( response, data ) {
    const childOccurenceInfos = response.parentChildrenInfos[0].childrenInfo;
    const childNdx = data.treeLoadInput.parentNode.levelNdx + 1;
    const parentUid = data.treeLoadInput.parentNode.uid;
    const pciUid = response.rootProductContext.uid;

    const elementToPciMap = null;
    var newVMNodes = aceViewModelTreeNodeCreateService.createVMNodesForGivenOccurrences( childOccurenceInfos, childNdx, pciUid, elementToPciMap, parentUid );
    var vmNodes = [];
    // As the user expands the parent partitions, add the child partitions to the list of existing VM Nodes.
    if ( vmNodes.length > 0 ) {
        _.forEach( newVMNodes, function( newVMNode ) {
            vmNodes.push( newVMNode );
        } );
    } else {
        vmNodes = newVMNodes;
    }
    //need to set is it a search or normal load method
    data.dispatch( { path: 'data.state.dbValue', value: 'load' } );

    return {
        parentNode: data.treeLoadInput.parentNode,
        childNodes: vmNodes,
        totalChildCount: newVMNodes.length,
        startChildNdx: 0
    };
}

/**
 *
 * When user changes the recipe operator, change the selections based on the recipe operator.
*/
export function doSelectionOnPartitionOperatorModified( data, viewKey, partitionScheme ) {
    data.dispatch( { path: 'data.state.dbValue', value: 'load' } );
    checkPartitionsInRecipe( data, viewKey, partitionScheme );
    var prevSelectedPartitions = data.dataProviders.partitionDataProvider.getSelectedObjects();
    return { prevSelectedPartitions };
}

/**
 * Check the Partitions in Recipe after the properties are loaded.
*/
export function doSelectionOnLaunchOfPartitionPanel( data, viewKey, partitionScheme ) {
    data.dispatch( { path: 'data.state.dbValue', value: 'load' } );
    checkPartitionsInRecipe( data, viewKey, partitionScheme );
    var prevSelectedPartitions = data.dataProviders.partitionDataProvider.getSelectedObjects();
    return {  prevSelectedPartitions };
}

export let modifyRecipeWithUpdatedValue = function( recipe ) {
    return { recipe };
};

export let resetVariables = function( ) {
    var newlySelectedPartitions = [];
    var unSelectedPartitions = [];
    return { newlySelectedPartitions, unSelectedPartitions  };
};

export default exports = {
    buildTree,
    getParentUid,
    getProductContext,
    loadColumns,
    loadProperties,
    loadTreeTableProperties,
    getFilterObject,
    buildSearchResults,
    getPartitionHierarchy,
    onPartitionSelection,
    getPartitionUIDFromNode,
    showConfirmationMessageForUnsavedChanges,
    assignProductContext,
    doSelectionOnLaunchOfPartitionPanel,
    doSelectionOnPartitionOperatorModified,
    saveUpdatedPartitionRecipeWithPWARefresh,
    saveUpdatedPartitionRecipeWithoutPWARefresh,
    updatePartitionData,
    resetVariables,
    modifyRecipeWithUpdatedValue
};
/**
 * Register the service
 *
 * @memberof NgServices
 * @member fgf0PartitionHierarchyPopupService
 */
app.factory( 'fgf0PartitionHierarchyPopupService', () => exports );

