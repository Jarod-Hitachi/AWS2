// Copyright (c) 2022 Siemens

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/subsetPanelService
 */
import appCtxService from 'js/appCtxService';
import AwFilterPanelUtils from 'js/AwFilterPanelUtils';
import commandMapSvc from 'js/commandsMapService';
import clientDataModel from 'soa/kernel/clientDataModel';
import uwPropertyService from 'js/uwPropertyService';
import dateTimeSvc from 'js/dateTimeService';
import occmgmtUtils from 'js/occmgmtUtils';
import localeSvc from 'js/localeService';
import messagingSvc from 'js/messagingService';
import proximityFilterSvc from 'js/fgfProximityFilterService';
import filterPanelService from 'js/filterPanelService';
import subsetPanelUtils from 'js/subsetPanelUtils';
import occmgmtGetSvc from 'js/aceGetService';
import _ from 'lodash';
import eventBus from 'js/eventBus';
import occmgmtStateHandler from 'js/occurrenceManagementStateHandler';

var exports = {};

var _oldProductUID = null;
var _onSubsetPanelCloseListener = null;
var distanceUnitLabel = null;
var _aceResetFlag = false;
var contextKey = null;

export let clearRecipe = function( inputSearchState, inputRecipeState, updateAtomicData, occContext ) {
    var recipeState = inputRecipeState;

    if( recipeState.isClearAll ) {
        var updatedRecipeOnClear = [];
        // Create dummy recipe first term with operator clear
        if( recipeState.recipe && recipeState.recipe.length > 0 ) {
            // If persisted recipe has non zero recipe term
            // Create recipe with one term and 'Clear' operator so that when user applies
            // the recipe, server understands it as clearing the recipe
            var recipeToClear = _.cloneDeep( recipeState.recipe[ 0 ] );
            recipeToClear.criteriaOperatorType = 'Clear';
            updatedRecipeOnClear.push( recipeToClear );
        }

        // If selected object is of type fgf0designsubsetElement ie.e workset, then apply clearrecipe in delayed mode.
        if ( occContext && occContext.rootElement && occContext.rootElement.type === 'Fgd0DesignSubsetElement' ) {
            updateRecipeInDelayedMode( updateAtomicData, inputRecipeState, inputSearchState, occContext, undefined, updatedRecipeOnClear );
        } else {
            updateRecipeInAutoMode( updateAtomicData, inputSearchState, occContext, undefined, updatedRecipeOnClear );
        }
    }
};

export let getCategoryValue = function( data, category, searchState ) {
    let categoryValue = data.categoryValue.dbValue;
    let searchStateContext = { ...searchState.value };
    let categories = searchStateContext.categories;

    if( categories && categories.length > 0 ) {
        for( let index = 0; index < categories.length; index++ ) {
            let eachCategory = categories[ index ];
            if( eachCategory.internalName === category.internalName ) {
                category.filterValues[0].prop.dbValue = categoryValue;
                categories[ index ] = category;
                break;
            }
        }
    }

    searchStateContext.categories = categories;
    searchState.update( searchStateContext );
};

export let initialize = function( ) {
    contextKey = appCtxService.ctx.aceActiveContext.key;
    loadConfiguration();
    //register necessary listener for this panel
    registerListeners();
    registerPreGetOcc4GExtPoints();

    occmgmtUtils.updateValueOnCtxOrState( 'contentRemoved', 'false', contextKey );
    // setting product value. This will avoid unnecessary getSubsetInfo call for same DSE.
    var selections = appCtxService.ctx.mselected;
    _oldProductUID = clientDataModel.getObject( occmgmtUtils
        .getProductContextForProvidedObject( selections[ selections.length - 1 ] ) ).props.awb0Product.dbValues[ 0 ];

    // Set recipe operator as filter when subset panel is opened initially.
    if( appCtxService.ctx[ contextKey ] !== undefined &&
          !appCtxService.ctx[ contextKey ].recipeOperator ) {
        appCtxService.updatePartialCtx( contextKey + '.recipeOperator', 'Filter' );
    }
};


/**
* Pre getOccurrences SOA extension point registration
*/
const registerPreGetOcc4GExtPoints = function() {
    // Populate filterCriteriaOperatorType request preference
    let conditionFunc = function( treeLoadInput, occContext ) {
        let pciUid;
        if ( occContext && occContext.currentState && occContext.currentState.pci_uid ) {
            pciUid = occContext.currentState.pci_uid;
        }
        var supportedFeatures =  occmgmtStateHandler.getSupportedFeaturesFromPCI( clientDataModel.getObject( pciUid ) );
        if( supportedFeatures && supportedFeatures['4GStructureFeature'] ) {
            return true;
        }
        return false;
    };
    let inputParamFunc = function( treeLoadInput, occContext, currentContext, soaInput ) {
        if( occContext.recipe && currentContext.recipeOperator && occContext.recipe.length > 0 ) {
            soaInput.inputData.requestPref.filterCriteriaOperatorType = [ currentContext.recipeOperator ];
        }
        populateFilterParameters( treeLoadInput, occContext, currentContext, soaInput );
    };
    let inputParamExtPoint = {
        key : '4GInputParamHandler', //unique identifier
        condition: conditionFunc,
        populateGetOccInput: inputParamFunc
    };
    occmgmtGetSvc.registerGetOccInputProvider( inputParamExtPoint );
};

var populateFilterParameters = function( treeLoadInput, occContext, currentContext, soaInput  ) {
    let filter = soaInput.inputData.filter;
    filter.searchFilterCategories = [];
    filter.searchFilterMap = {};

    let recipe;
    if( occContext.appliedFilters ) {
        recipe = occContext.recipe;
        let appliedFilters = occContext.appliedFilters;
        if( appliedFilters.filterCategories && appliedFilters.filterMap ) {
            filter.searchFilterCategories = appliedFilters.filterCategories;
            filter.searchFilterMap = appliedFilters.filterMap;
        }
    } else if( occContext.updatedRecipe ) {
        recipe = occContext.updatedRecipe;
        soaInput.inputData.requestPref.recipeUpdated =  [ 'true' ];
    }

    filter.fetchUpdatedFilters = false;
    filter.recipe = [];
    let criteriaTypeStr = currentContext.requestPref.criteriaType;

    if( criteriaTypeStr ) {
        let recipeInfo = {
            criteriaType: criteriaTypeStr
        };
        filter.recipe.push( recipeInfo );
    }

    if( recipe ) {
        filter.recipe.push.apply( filter.recipe, recipe );
    }

    filter.searchFilterFieldSortType = 'Priority';
    filter.searchSortCriteria = [];
};

export let updateSearchStateOnSubsetPanelLoad = ( searchState, recipeState ) => {
    var subsetInfo;
    //Subset Panel closed, so no filters information received from getOcc SOA response. Make a call to getSubsetInfo SOA
    if( appCtxService.ctx !== undefined && appCtxService.ctx[ contextKey ] !== undefined &&
          !appCtxService.ctx[ contextKey ].subsetPanelEnabled ||
          appCtxService.ctx[ contextKey ].subsetPanelEnabled === false ) {
        publishEventToFetchFilters( );
    } else {
        //Subset panel is opened but panel's data do not have any info so synch the filters information from aceActiveContext.context
        if( searchState.searchFilterCategories ) {
            updateFilterInfo( searchState, appCtxService.ctx[ contextKey ].searchFilterCategories, appCtxService.ctx[ contextKey ].searchFilterMap );
            getUpdatedRecipeState( recipeState, appCtxService.ctx[ contextKey ].recipe );
        }
        //Get the needed details to Show the recipe and filters from available info
        subsetInfo = exports.populateSubsetFilters( searchState );
    }
    return subsetInfo;
};

export let processGetSubsetInfoSoaResponse = ( response, searchState ) => {
    if( response && response.filterOut && response.filterOut.length > 0 ) {
        return initializeSearchStateFromSoaResponse( searchState, response.filterOut[ 0 ].searchFilterCategories, response.filterOut[ 0 ].searchFilterMap
        );
    }
};

var initializeSearchStateFromSoaResponse = function( searchState, searchFilterCategories, searchFilterMap ) {
    return updateFilterInfo( searchState, searchFilterCategories, searchFilterMap
    );
};

let updateFilterInfo = function( searchState, soaResponseCategories, soaResponseFilterMap  ) {
    if( soaResponseCategories === undefined || soaResponseCategories.length === 0 ) {
        return searchState;
    }
    const newSearchData = { ...searchState };
    newSearchData.searchFilterCategories = soaResponseCategories;
    newSearchData.searchFilterMap = _.cloneDeep( soaResponseFilterMap );
    newSearchData.bulkFiltersApplied = false;
    var subsetInfo = populateSubsetFilters( newSearchData );
    var processedCategories = subsetInfo.categories;
    for( var index = 0; index < processedCategories.length; ) {
        if( processedCategories[index] !== undefined && processedCategories[index].categoryType === 'Proximity' && subsetPanelUtils.getValidProximityTarget().length === 0 ) {
            processedCategories.splice( index, 1 );
            continue;
        }
        var responseCategory = _.find( soaResponseCategories, function( cat ) {
            if( processedCategories[ index ].internalName === cat.internalName ) {
                return cat;
            }
        } );
        if( responseCategory ) {
            processedCategories[ index ].hasMoreFacetValues = responseCategory.endReached;
            processedCategories[ index ].isServerSearch = !responseCategory.endReached;
            processedCategories[ index ].startIndexForFacetSearch = responseCategory.endIndex;
        }

        if( processedCategories[ index ].categoryType === 'Attribute' ) {
            processedCategories[ index ].type = 'TextFilter';
        } else if( processedCategories[ index ].categoryType === 'Proximity' ) {
            processedCategories[ index ].type = 'ProximityFilter';
        } else if( processedCategories[index].categoryType === 'Partition' && _isSelectionFromBaseline() ) {
            processedCategories[ index ].type = 'StringFilter';
        } else if( processedCategories[index].categoryType === 'Partition' && !_isSelectionFromBaseline() ) {
            processedCategories[ index ].type = 'ProximityFilter';
        }

        index++;
    }
    newSearchData.categories = processedCategories;
    newSearchData.searchInProgress = false;
    return newSearchData;
};

export let getRecipeStateFromSoa = ( response, recipeState ) => {
    if( response && response.filterOut && response.filterOut.length > 0 ) {
        return getUpdatedRecipeState( recipeState, response.filterOut[ 0 ].recipe );
    }
};

export let getUpdatedRecipeState = ( inRecipeState, recipe ) => {
    var recipeState = { ...inRecipeState };
    recipeState.recipe = recipe;
    return recipeState;
};

/*
* this function iterate over filterValues collect all filterMap values and return
* @param {fliterValues} fliterValues is array of filterCategories and filterMap
* @returns array of values
*/
var getFilterMap = function( fliterValues ) {
    var filterMapValues = [];
    for( var i = 0; i < fliterValues.length; i++ ) {
        filterMapValues.push( fliterValues[i].filterMap );
    }
    return filterMapValues;
};

/**
   * This function will create a structure for holding SOA input for given filter category.
   *
   * @param {Object} category - Category object for the selected filter.
   * @return {object} - Search filter category object which holds SOA input.
   */
var createSearchFilterCategoryForSOA = function( category ) {
    var searchFilterCategory = {};
    searchFilterCategory.categoryType = category.categoryType;
    searchFilterCategory.defaultFilterValueDisplayCount = category.defaultFilterValueDisplayCount;
    searchFilterCategory.displayName = category.displayName;
    searchFilterCategory.editable = category.editable;
    searchFilterCategory.internalName = category.internalName;
    searchFilterCategory.isHierarchical = false;
    searchFilterCategory.isMultiSelect = false;
    searchFilterCategory.quickSearchable = false;
    return searchFilterCategory;
};

/**
   * This function will create a structure for holding SOA input filter map for given filter value.
   *
   * @param {Object} filter - filter value object for the selected filter category.
   * @param {Object} category - Category object for the selected filter.
   * @return {object} - Search filter map object which holds SOA input.
   */
var createSearchFilterMapForSOA = function( filter, category ) {
    var searchFilterMap = {};
    searchFilterMap.count = filter.count;
    searchFilterMap.endDateValue = filter.endDateValue;
    searchFilterMap.endNumericValue = filter.endNumericValue;
    searchFilterMap.hasChildren = false;
    searchFilterMap.searchFilterType = category.categoryType;
    searchFilterMap.selected = true;
    searchFilterMap.startDateValue = filter.startDateValue;
    searchFilterMap.startEndRange = '';
    searchFilterMap.startNumericValue = filter.startNumericValue;
    searchFilterMap.stringDisplayValue = 'dummy';
    searchFilterMap.stringValue = filter.stringValue;
    return searchFilterMap;
};

/**

   * This method will create a filter input for SOA communication when a user selects a filter value filter category.
   *
   * @param {Object} category - Filter category object of the selected filter value.
   * @param {Object} filter - Selected filter value from the filter category.
   * @param {Object} appliedFilters currently applied filters
   * @return {object} - Returns the applied filters information in the Search filter category and search filter map object to use in SOA input.
   */
export let createInputFilters = function( category, filter, appliedInputFilters ) {
    var searchFilterCategories;
    var searchFilterMap;

    var appliedFilters = _.cloneDeep( appliedInputFilters );

    var categoryExist = false;

    if( appliedFilters && appliedFilters.filterCategories ) {
        searchFilterCategories = _.filter( appliedFilters.filterCategories, function( tempCat ) {
            return tempCat.internalName === category.internalName;
        } );

        if( searchFilterCategories && searchFilterCategories.length > 0 ) {
            categoryExist = true;
            searchFilterMap = appliedFilters.filterMap[ category.internalName ];

            var filterValueApplied = _.filter( searchFilterMap, function( filterValue ) {
                return filterValue.stringValue === filter.stringValue;
            } );

            if( filterValueApplied && filterValueApplied.length > 0 ) { //Filter value is applied, so now remove it
                _.remove( searchFilterMap, function( filterValue ) {
                    return filterValue.stringValue === filter.stringValue;
                } );

                //After removing filter value if searchFilterMap is empty then remove the category and filter values from applied filer
                if( searchFilterMap.length === 0 ) {
                    delete appliedFilters.filterMap[ category.internalName ];
                    _.remove( appliedFilters.filterCategories, function( tempCat ) {
                        return tempCat.internalName === category.internalName;
                    } );

                    //After removing the filterCategory and filterMap entries if appliedFilter is empty then delete the same
                    if( appliedFilters.filterCategories.length === 0 ) {
                        delete appliedFilters.filterMap;
                        delete appliedFilters.filterCategories;
                    }
                }

                return appliedFilters;
            }
        }
    }

    if( !categoryExist ) {
        //set the search filter category.
        searchFilterCategories = createSearchFilterCategoryForSOA( category );
    }
    //set the filter values Map for this category.
    var searchFilterMapObj = createSearchFilterMapForSOA( filter, category );

    if( !categoryExist ) {
        if( appliedFilters && appliedFilters.filterCategories ) {
            appliedFilters.filterCategories.push( searchFilterCategories );
            appliedFilters.filterMap[ searchFilterCategories.internalName ] = [ searchFilterMapObj ];
        } else {
            var filterMap = {};
            filterMap[ searchFilterCategories.internalName ] = [ searchFilterMapObj ];

            appliedFilters = {
                filterCategories: [ searchFilterCategories ],
                filterMap: filterMap
            };
        }
    } else {
        searchFilterMap.push( searchFilterMapObj );
    }

    return appliedFilters;
};

/**
   *Function to prepare the attribute filter input for using in SOA input
   * @param {Object} category - Filter category object of the selected filter value.
   * @return {object} - Returns the attribute filters information in the Search filter category and search filter map object to use in SOA input. *
   */
function applyAttributeFilter( category ) {
    var attributeFilterToMultiValueMap = [];
    if( category.filterValues[ 0 ].prop ) {
        if( !_.isEmpty( category.filterValues[ 0 ].prop.dbValue ) ||
              category.filterValues[ 0 ].prop.dbValue !== '' && ( category.filterValues[ 0 ].prop.type === 'DOUBLE' ||
                  category.filterValues[ 0 ].prop.type === 'INTEGER' ) ) {
            var multiValueSeparator = appCtxService.ctx.preferences.AW_MultiValue_Separator ? appCtxService.ctx.preferences.AW_MultiValue_Separator[0] : '\n';
            var categoryValues = category.filterValues[ 0 ].prop.dbValue.split( multiValueSeparator );
            for( var i = 0; i < categoryValues.length; i++ ) {
                var filterCategory = createSearchFilterCategoryForSOA( category );

                //Can not reuse the filter map preparation function, so define the values here itself
                var filterMapValue = {
                    count: 0,
                    endNumericValue: 0,
                    endDateValue: '',
                    hasChildren: false,
                    searchFilterType: category.categoryType,
                    selected: true,
                    startDateValue: '',
                    startEndRange: '',
                    startNumericValue: 0,
                    stringDisplayValue: ''
                };

                if( category.filterValues[ 0 ].prop.type === 'ObjectFilter' ) {
                    filterCategory.endIndex = category.endIndex;
                    filterCategory.endReached = category.endReached;
                } else if( category.filterValues[ 0 ].prop.type === 'DATE' ) {
                    filterMapValue.stringValue = dateTimeSvc
                        .formatSessionDateTime( category.filterValues[ 0 ].prop.dbValue );
                } else if( category.filterValues[ 0 ].prop.type === 'DOUBLE' ||
                    category.filterValues[ 0 ].prop.type === 'INTEGER' ) {
                    filterMapValue.stringValue = category.filterValues[ 0 ].prop.dbValue.toString();
                } else {
                    filterMapValue.stringValue = categoryValues[i];
                }

                attributeFilterToMultiValueMap[i] = {
                    filterCategories: filterCategory,
                    filterMap: filterMapValue
                };
            }
            return attributeFilterToMultiValueMap;
        }
    }
    return;
}

/**
   * Dummy function register to do nothing when clicked on the Category header as we do not have chartting capability based on selected category.
   * However similar chartting capability avaliable in the Search and Change location. As the directive is generic we can not ignore the input.
   * In future can request search team to mark the sirective property as optional.
   *
   *@param {Object} category - Selected filter category
   *
   */
export let selectCategory = function( category ) {};

var stopListeningToSubsetPanelCloseEvent = function() {
    if( _onSubsetPanelCloseListener ) {
        eventBus.unsubscribe( _onSubsetPanelCloseListener );
        _onSubsetPanelCloseListener = null;
    }
};

var unregisterListeners = function() {
    stopListeningToSubsetPanelCloseEvent();
};

// Reset all necessary values once Subset panel is closed.
var startListeningToSubsetPanelCloseEvent = function() {
    if( !_onSubsetPanelCloseListener ) {
        _onSubsetPanelCloseListener = eventBus.subscribe( 'appCtx.register', function( eventData ) {
            if( eventData && eventData.name === 'activeNavigationCommand' && _onSubsetPanelCloseListener ) {
                //unset the flag for subset panel enabled
                appCtxService.updatePartialCtx( contextKey + '.subsetPanelEnabled', false );

                // Reset product value
                _oldProductUID = null;

                //Clear existing category search criteria, if already present
                if( appCtxService.getCtx( contextKey + '.categorysearchcriteria' ) ) {
                    appCtxService.unRegisterCtx( contextKey + '.categorysearchcriteria' );
                }

                // Reset content updated flag
                if( appCtxService.getCtx( contextKey + '.contentRemoved' ) ) {
                    appCtxService.unRegisterCtx( contextKey + '.contentRemoved' );
                }

                // Unregister all listeners when panel is closed.
                unregisterListeners();
            }
        }, 'subsetPanelService' );
    }
};

// This method registers necessary listeners
var registerListeners = function() {
    startListeningToSubsetPanelCloseEvent();
};

/**
   * Function to reload the subset panel's content
   * @param {Object} searchState: search state object.
   * @param {Object} recipeState: recipe state object.
   */
export let reloadSubsetPanelContent = function( searchState, recipeState ) {
    var selections = appCtxService.getCtx( 'mselected' );
    var newProductUID = clientDataModel.getObject( occmgmtUtils
        .getProductContextForProvidedObject( selections[ selections.length - 1 ] ) ).props.awb0Product.dbValues[ 0 ];

    //For DSE, we want to trigger getSubsetInfo only when DSE is changed. This will avoid unnecessary getSubsetInfo call for same DSE.
    if( ( !_oldProductUID || _oldProductUID !== newProductUID ) && _isSelectionFromDSE() ) {
        exports.getSubsetFilters( searchState, recipeState );
        _oldProductUID = newProductUID;
    }
};

var publishEventToFetchFilters = function( ) {
    var eventData = {};
    eventBus.publish( 'occmgmt4gf.fetchSubsetInfo', eventData );
    appCtxService.updatePartialCtx( contextKey + '.subsetPanelEnabled', true );
};

/**
   * This method fetches subset info for the currently selected product. For DSE, this will make SOA call to fetch
   * updated filter information   *
   * @param {Object} searchState: search state object.
   * @param {Object} recipeState: recipe state object.
   * @returns {Object} The SubsetInfo object which holds filter categories and recipe to be shown in Subset panel.
   */
export let getSubsetFilters = function( searchState, recipeState ) {
    var subsetInfo = {};
    if(  searchState ) {
        updateFilterInfo( searchState, undefined, undefined );
    }

    if(  recipeState ) {
        getUpdatedRecipeState( recipeState, null );
    }

    //Make sure to clean the content of Subset panel before SOA call so that no ambiguities remained on UI
    subsetInfo = exports.populateSubsetFilters( searchState );
    var eventData = {};

    //trigger the event so that filters information is fetched
    eventBus.publish( 'occmgmt4gf.fetchSubsetInfo', eventData );

    //set the subset panel enabled variable as true, since the getSubsetInfo2 call has been made to open the panel.
    appCtxService.updatePartialCtx( contextKey + '.subsetPanelEnabled', true );
    return subsetInfo;
};

/**
   * This function generates a list of filter categories to be shown on Subset panel, by reading soaFilterCategories from input data
   filterType
   * @param {Object} searchState: search State atomic data.
   * @returns {Object} The SubsetInfo object which holds filter categories and recipe to be shown in Subset panel.
   */
export let populateSubsetFilters = function( searchState ) {
    var subsetInfo = {};
    var tmpCategories = [];

    var soaFilterCategories = null;
    var soaFilterMap = null;
    var recipe = null;

    if( searchState !== undefined ) {
        soaFilterCategories = searchState.searchFilterCategories;
        soaFilterMap = searchState.searchFilterMap;
    }

    //Populate filters
    if( soaFilterCategories !== null ) {
        for( var i = 0; i < soaFilterCategories.length; i++ ) {
            soaFilterCategories[ i ].isExcludeCategorySupported = false;
            var catType = soaFilterCategories[ i ].categoryType;

            switch ( catType ) {
                case 'Proximity':
                    //Populate Proximity filters
                    tmpCategories.push( buildProximityFilter( searchState, i, soaFilterCategories[ i ] ) );
                    break;
                case 'Partition':
                    //Populate partition filters
                    tmpCategories.push( buildPartitionFilter( searchState, i, soaFilterCategories[ i ] ) );
                    break;
                case 'Attribute':
                    //Populate Property filters
                    var propValue = soaFilterMap[ String( soaFilterCategories[ i ].internalName ) ];
                    if( propValue !== null ) {
                        var filterType = propValue[ 0 ].searchFilterType;
                        var propType = getPropertyTypeForFilterType( filterType );

                        // For logicalFilter, Filter-type is "String", but they are not editable, so we want to
                        // hide TextBox for logical filter and display them as Partition Filters
                        // For a attribute having LOV associated with it, filterType is 'ObjectFilter' and displaying them as Partition Filters
                        if( filterType === 'StringFilter' && !soaFilterCategories[ i ].editable || filterType === 'ObjectFilter' ) {
                            tmpCategories.push( buildListPropertyFilter( searchState, i, soaFilterCategories[ i ], filterType ) );
                        } else {
                            tmpCategories.push( buildPropertyFilter( i, propType, soaFilterCategories[ i ] ) );
                        }
                    }
                    break;
                default:
            }
        }
    }

    if( recipe ) {
        subsetInfo.recipe = recipe;
    }

    subsetInfo.categories = tmpCategories;

    return subsetInfo;
};

/**
   * Get the property type for given filter type
   *
   * @param {String} filterType - the Filter type
   * @returns {String} Filter type to used in filter input preparation
   */
function getPropertyTypeForFilterType( filterType ) {
    var propType;

    if( filterType === 'StringFilter' ) {
        propType = 'STRING';
    } else if( filterType === 'DateFilter' ) {
        propType = 'DATE';
    } else if( filterType === 'IntegerFilter' ) {
        propType = 'INTEGER';
    } else if( filterType === 'NumericFilter' ) {
        propType = 'DOUBLE';
    }

    return propType;
}
/**
   * Build a property filter of type specified to be added at the given index.
   *
   * @param {int} categoryIndex - the category index
   * @param {String} propType - the property type
   * @param {Object} curFilterCategory - the current filter category
   * @returns {Object} The category with property filter
   */
function buildPropertyFilter( categoryIndex, propType, curFilterCategory ) {
    var tmpCategory = {};
    tmpCategory.index = categoryIndex;
    tmpCategory.categoryType = curFilterCategory.categoryType;
    tmpCategory.hasValidPWASelections = false;

    tmpCategory.displayName = curFilterCategory.displayName;
    tmpCategory.internalName = curFilterCategory.internalName;
    tmpCategory.defaultFilterValueDisplayCount = 5;
    tmpCategory.showExpand = true;
    tmpCategory.expand = true;
    tmpCategory.showMoreFilter = false;
    tmpCategory.currentCategory = '';
    tmpCategory.showEnabled = false;
    tmpCategory.editable = curFilterCategory.editable;

    var filterValues = [];
    filterValues.push( proximityFilterSvc.getFilterValue( 0 ) );
    tmpCategory.filterValues = filterValues;
    // add results parameter because the view will be referring to that
    tmpCategory.filterLimitForCategory = filterPanelService.getFilterLimitForCategory( tmpCategory );
    tmpCategory.showStringFilter = false;
    tmpCategory.showFilterText = false;
    tmpCategory.showMoreFilter = false;

    //add view model property
    var vmProperty = uwPropertyService.createViewModelProperty( '', '', propType, '', '' );
    vmProperty.isEditable = true;
    vmProperty.propertyDisplayName = curFilterCategory.displayName;
    tmpCategory.filterValues[ 0 ].prop = vmProperty;
    tmpCategory.values = tmpCategory.filterValues;
    return tmpCategory;
}

/**
   * Build a proximity filter to be added at the given index.
   *
   * @param {Object} searchState - search State
   * @param {int} categoryIndex - the category index
   * @param {Object} curFilterCategory - the current filter category
   *
   * @returns {Object} The category with property filter
   */
function buildProximityFilter( searchState, categoryIndex, curFilterCategory ) {
    var validTargets = subsetPanelUtils.getValidProximityTarget();

    var _proximityCat = {};
    _proximityCat.index = categoryIndex;
    _proximityCat.categoryType = curFilterCategory.categoryType;

    //show this category only if there are selections in PWA
    _proximityCat.hasValidPWASelections = true;
    _proximityCat.displayName = curFilterCategory.displayName;
    _proximityCat.internalName = curFilterCategory.internalName;
    _proximityCat.defaultFilterValueDisplayCount = curFilterCategory.defaultFilterValueDisplayCount;
    _proximityCat.showExpand = true;
    _proximityCat.expand = true;
    _proximityCat.showMoreFilter = false;
    _proximityCat.currentCategory = '';
    _proximityCat.showEnabled = false;

    var filterValues = [];
    filterValues.push( proximityFilterSvc.getFilterValue( 0 ) );
    _proximityCat.filterValues = filterValues;
    _proximityCat.showStringFilter = false;
    _proximityCat.showFilterText = false;
    _proximityCat.showMoreFilter = false;

    //add view model property for distance
    //Read local value for Distance property
    var resource = 'Occmgmt4GFMessages';
    var localTextBundle = localeSvc.getLoadedText( resource );
    var distanceLabel = localTextBundle.DistancePropLabel;
    if( distanceUnitLabel ) {
        distanceLabel = distanceLabel + ' (' + distanceUnitLabel + ') ';
    }
    var vmProperty = uwPropertyService.createViewModelProperty( '', distanceLabel, 'DOUBLE', '', '' );
    vmProperty.isEditable = true;
    vmProperty.isRequired = true;
    vmProperty.propertyLabelDisplay = 'PROPERTY_LABEL_AT_TOP';
    _proximityCat.filterValues[ 0 ].prop = vmProperty;
    _proximityCat.values = _proximityCat.filterValues;

    // add results parameter because the view will be referring to that
    _proximityCat.filterLimitForCategory = filterPanelService.getFilterLimitForCategory( _proximityCat );

    //add view model property for selections
    if( validTargets.length > 0 ) {
        searchState.validTargetsForProximity = validTargets;
    } else {
        searchState.validTargetsForProximity = [];
    }

    return _proximityCat;
}

/**
   * Update the data object from Application Context
   *
   * @param {Object} validTargetsForProximity valid Targets for
   * @param {Object} searchState - searchState object
   * @param {Object} occContext - OccContext object
   *
   */
export let updateSelectionForProximity = function( validTargetsForProximity, inSearchState ) {
    let searchState;

    if( validTargetsForProximity ) {
        var validTargets = subsetPanelUtils.getValidProximityTarget();
        if( validTargets !== validTargetsForProximity ) {
            let searchFilterCategories = inSearchState.searchFilterCategories;
            let searchFilterMap = inSearchState.searchFilterMap;
            searchState =  initializeSearchStateFromSoaResponse( inSearchState, searchFilterCategories, searchFilterMap );
        }

        if( validTargets.length > 0 ) {
            validTargetsForProximity = validTargets;
        } else {
            validTargetsForProximity = [];
        }
        return { searchState,  validTargetsForProximity };
    }
};

/**
   * Build a partition filter to be added at the given index.
   * @param {Object} searchState - searchState
   * @param {int} categoryIndex - the category index
   * @param {Object} curFilterCategory - the current filter category
   * @returns {Object} The category with property filter
   */
function buildPartitionFilter( searchState, categoryIndex, curFilterCategory ) {
    var tmpCategory = {};
    tmpCategory.index = categoryIndex;
    tmpCategory.displayName = curFilterCategory.displayName;
    tmpCategory.hasValidPWASelections = false;

    tmpCategory.internalName = curFilterCategory.internalName;
    tmpCategory.defaultFilterValueDisplayCount = curFilterCategory.defaultFilterValueDisplayCount;
    tmpCategory.showExpand = true;
    tmpCategory.expand = true;
    tmpCategory.showMoreFilter = false;
    tmpCategory.categoryType = curFilterCategory.categoryType;
    tmpCategory.showEnabled = false;
    tmpCategory.editable = curFilterCategory.editable;

    if( appCtxService.getCtx( 'aceActiveContext.context.categorysearchcriteria' ) ) {
        var searchCriteria = appCtxService.getCtx( 'aceActiveContext.context.categorysearchcriteria' );
        if( searchCriteria.indexOf( curFilterCategory.internalName ) >= 0 ) {
            var values = searchCriteria.split( '^' );
            tmpCategory.filterBy = values[ 2 ];
        }
    }

    tmpCategory.filterValues = getFiltersForCategory( searchState, curFilterCategory.internalName );
    var type = tmpCategory.filterValues[ 0 ].type;
    if( type === 'StringFilter' ) {
        tmpCategory.showStringFilter = true;
    }

    tmpCategory.showFilterText = true;

    if( tmpCategory.filterValues.length > tmpCategory.defaultFilterValueDisplayCount + 1 ) {
        tmpCategory.showMoreFilter = true;
    }
    // add results parameter because the view will be referring to that
    tmpCategory.filterLimitForCategory = filterPanelService.getFilterLimitForCategory( tmpCategory );
    return tmpCategory;
}

/**
   * Build a property filter having list of values to be added at the given index.
   *
   * @param {Object} searchState - search state
   * @param {int} categoryIndex - the category index
   * @param {Object} curFilterCategory - the current filter category
   * @param {String} filterType - Type of filter
   * @returns {Object} The category with property filter
   */
function buildListPropertyFilter( searchState, categoryIndex, curFilterCategory, filterType ) {
    var tmpCategory = buildPartitionFilter( searchState, categoryIndex, curFilterCategory );

    if( filterType === 'ObjectFilter' ) {
        tmpCategory.hasMoreFacetValues = !curFilterCategory.endReached;
        tmpCategory.endIndex = curFilterCategory.endIndex;
        tmpCategory.endReached = curFilterCategory.endReached;
        tmpCategory.lastFilteredValue = '';
        tmpCategory.filterBy = '';
        appCtxService.updatePartialCtx( 'search.valueCategory', tmpCategory );
    }

    return tmpCategory;
}

/**
   * Build filterValue objects based on filter category.
   *
   * @param {Object} data: Input data object from the view model.
   * @param {String} internalName - the internal name of the input category. This name acts as a key for category
   *            filter map, which contains filter values.
   * @returns {Object} The category with partition filters
   */
function getFiltersForCategory( searchState, internalName ) {
    var filterValues = [];
    var soaFilterMap = searchState.searchFilterMap;

    for( var i = 0; i < soaFilterMap[ internalName ].length; i++ ) {
        filterValues.push( proximityFilterSvc.getFilterValue( soaFilterMap[ internalName ][ i ] ) );
    }

    return filterValues;
}

var isWorksetOpen = function( occContext ) {
    if( occContext.topElement && occContext.topElement.props.awb0UnderlyingObject ) {
        var underlyingObject = clientDataModel.getObject( occContext.topElement.props.awb0UnderlyingObject.dbValues[ 0 ] );
        if( underlyingObject.modelType.typeHierarchyArray.indexOf( 'Cpd0WorksetRevision' ) > -1 ) {
            return true;
        }
    }
    return false;
};

/**
   * This method is to do post processing after getOcc* SOA call is done. This includes populating Subset panel's
   * Viewmodel data, clearing temp variables in ctx and resetting panel.
   *
   * @param {object} data: The data object from the view model.
   * @returns {Object} Returns the SubsetInfo object which holds the filter category and filters values prepased using the filter information obtain from SOA response
   */
export let performPostProcessingOnLoad = function( occContext, inRecipeState, updateAtomicData ) {
    // On Reset Subset panel should show correct recipe
    if( _aceResetFlag ) {
        let newRecipeState = { ...inRecipeState };
        newRecipeState.recipe = occContext.recipe;
        let updateRecipeAtomicData = updateAtomicData.recipeState;
        updateRecipeAtomicData( newRecipeState );
        _aceResetFlag = false;
    }

    _removeTempRecipeObjFromAppCtx( occContext );
};

export let modifySearchAndRecipeStateWithUpdatedFilters = ( searchState, recipeState, searchFilterCategories, searchFilterMap, recipe, updateAtomicData ) => {
    if( searchFilterMap && searchState.searchInProgress ) {
        const newSearchState = initializeSearchStateFromSoaResponse( searchState, searchFilterCategories, searchFilterMap );
        const newRecipeState = { ...recipeState };
        newRecipeState.recipe = _.cloneDeep( recipe );
        newRecipeState.isClearAll = false;
        let updateSearchAtomicData = updateAtomicData.searchState;
        let updateRecipeAtomicData = updateAtomicData.recipeState;
        updateRecipeAtomicData( newRecipeState );
        updateSearchAtomicData( newSearchState );

        // Fire Event to update recipe in the data section of Partition Hierarchy Dialog.
        eventBus.publish( 'updateLocalValuesInPartitionHierarchyDialog', {
            recipe: recipe
        } );
    }
};

/**
   * This method is to set a flag to indicate ACE reset which an use used later to reset subset filters
   */
export let updateAceResetFlag = function() {
    _aceResetFlag = true;
};

/**
   * Function to check if the selection is done from Subset or not
   * @returns {boolean} Flag indicating if selection is done from Subset or not
   */
function _isSelectionFromDSE() {
    var selections = appCtxService.ctx.mselected;
    var parentObject = selections[ selections.length - 1 ];
    do {
        //TODO: This needs to be re-implemented. Story AW-50387 created to track this.
        if( parentObject.modelType !== undefined && parentObject.modelType.typeHierarchyArray.indexOf( 'Fgd0DesignSubsetElement' ) > -1 ) {
            return true;
        }
        var parentUid = occmgmtUtils.getParentUid( parentObject );
        parentObject = clientDataModel.getObject( parentUid );
    } while( parentObject );

    return false;
}

function _isSelectionFromBaseline() {
    var selections = appCtxService.ctx.mselected;
    var parentObject = selections[ selections.length - 1 ];
    do {
        //TODO: This needs to be re-implemented. Story AW-50387 created to track this.
        if( parentObject.modelType !== undefined && parentObject.modelType.typeHierarchyArray.indexOf( 'Fgf0BaselineRevisionElement' ) > -1 ) {
            return true;
        }
        var parentUid = occmgmtUtils.getParentUid( parentObject );
        parentObject = clientDataModel.getObject( parentUid );
    } while( parentObject );

    return false;
}

/**
   * This method is to post process the occgmmtContext object and remove the updatedRecipe and appliedFilters
   * objects from there. These are temp variables created only to hold the changes for creating the SOA input.
   */
function _removeTempRecipeObjFromAppCtx( occContext ) {
    let occContextVal = occContext.getValue();
    if( occContextVal.appliedFilters  || occContextVal.updatedRecipe ) {
        let value = {
            appliedFilters: undefined,
            updatedRecipe: undefined
        };
        occmgmtUtils.updateValueOnCtxOrState( '', value, occContext );
    }
}

/* Function to toggle the n-Selected link
   * @param {Boolean} value isShowMore flag
   *  @return{Boolean} isShowMore flag
   */
export let toggleShowMore = function( value ) {
    return !value;
};

/**
   * This method is to set recipe term operator for newly added filters.
   *
   * @param {object} commandId : The command id corresponding to a filter to be applied.
   */
export let toggleRecipeOperator = function( commandId ) {
    console.log( appCtxService.ctx );
    appCtxService.updatePartialCtx( contextKey + '.recipeOperator', commandId );
    eventBus.publish( 'occmgmt4gf.operatorModified' );
};

var omitUnwantedProperties = function( recipe, propertiesToOmit ) {
    var outRecipe = [];
    if( recipe ) {
        _.forEach( recipe, function( term ) {
            var outTerm = _.omit( term, propertiesToOmit );
            if( outTerm.subCriteria && outTerm.subCriteria.length > 0 ) {
                outTerm.subCriteria = omitUnwantedProperties( outTerm.subCriteria, [ '$$hashKey' ] );
            }
            outRecipe.push( outTerm );
        } );
    }
    return outRecipe;
};

//update active context and refresh sublocation on recipe update
export let updateContextOnRecipeUpdate = function( updatedRecipe, occContext, recipeState, searchState, stateUpdater, isDelayedFilterSupport ) {
    var aceActiveContext = appCtxService.getCtx( 'aceActiveContext.context' );

    // Need to remove $$hashkey as it is added if the recipe in View Model is not tracked by $index
    // We are not tracking recipe by $index so that updates to recipe are reflected in the View whenever the recipe changes
    updatedRecipe = omitUnwantedProperties( updatedRecipe, [ '$$hashKey' ] );

    // Populate category search criteria in requestpref
    var categorysearchcriteria = appCtxService.getCtx( 'aceActiveContext.context.categorysearchcriteria' );
    if( categorysearchcriteria ) {
        occmgmtUtils.updateValueOnCtxOrState( 'requestPref.categorysearchcriteria', categorysearchcriteria, aceActiveContext );
    }

    if( !isDelayedFilterSupport ) {
        updateRecipeInAutoMode( stateUpdater, searchState, occContext, undefined, updatedRecipe );
    } else {
        saveUpdatedRecipeInDelayMode( stateUpdater, recipeState, searchState, occContext, undefined, updatedRecipe );
    }
};

var loadConfiguration = function() {
    var promise = proximityFilterSvc.getDistanceUnit();
    if( promise ) {
        promise.then( function( distanceLabel ) {
            distanceUnitLabel = distanceLabel;
        } );
    }
};

/**
 * To switch between discovery sub panel and structure filter panel
 * @param {Object} sharedData - shared data
 * @param {Object} occmgmtContext - current occContext object
 * @returns {Object} sharedData - updated shared data
 */
export const updateSharedActiveViewBasedOnPCI = ( sharedData, occmgmtContext ) => {
    let newSharedData = sharedData && sharedData.value ? { ...sharedData.getValue() } : {};

    let currentActiveView = newSharedData.activeView;

    if( occmgmtContext && occmgmtContext.supportedFeatures && occmgmtContext.supportedFeatures['4GStructureFeature'] ) {
        if( currentActiveView && ( currentActiveView === '4GStructureFeature' || currentActiveView === 'ProximitySubPanel' ) ) {
            return newSharedData;
        }
        newSharedData.activeView = 'FgfSubset';
    } else {
        newSharedData.activeView = 'FgfSubset';
    }

    return newSharedData;
};


/**
     * This function is to process the performFacetSearch SOA response.
     * It is called when More... is clicked and on search within the facet.
     *
     * @param {Object} response SOA response of performFacetSearch SOA
     * @param {Object} searchState search state for view
     * @param {Object} searchStateUpdater search state updater
     * @param {Object} categoryForFacetSearchInput search input  category info for SOA
     * @param {Object} category face category

     */
export let updateCategoriesAfterFacetSearch = function( response, searchState, searchStateUpdater, categoryForFacetSearchInput, category ) {
    let updateSearchStateAtomicData = searchStateUpdater.searchState;
    let modifiedSearchFilterMap = searchState.searchFilterMap;
    if( response.filterOut.length && response.filterOut[0].searchFilterMap ) {
        modifiedSearchFilterMap = AwFilterPanelUtils.setMapForFilterValueSearch( response.filterOut[0].searchFilterMap,
            searchState, category, categoryForFacetSearchInput.startIndex );
        category.filterValues = getFiltersForCategory( searchState, category.internalName );
    }

    if( response.filterOut.length && response.filterOut[0].endReached !== undefined ) {
        category.hasMoreFacetValues = response.filterOut[0].endReached;
    }
    if( !category.isServerSearch && category.hasMoreFacetValues ) {
        category.isServerSearch = true;
    }
    category.numberOfFiltersShown = category.filterValues.length;
    category.expand = true;
    let modifiedCategoriesExpandCollapseMap = AwFilterPanelUtils.setCategoryExpandCollapseStateInSearchState( searchState.categoriesExpandCollapseMap, category.internalName, category.expand );
    category.isPopulated = Boolean( category.filterValues && ( _.isArray( category.filterValues ) && category.filterValues.length > 0 ||
        !_.isArray( category.filterValues ) ) );
    category.updateNumberOfFiltersShown = categoryForFacetSearchInput.startIndex > 0;


    // Update categories in search state
    let categories = searchState.categories;
    for( let index = 0; index < categories.length; index++ ) {
        if( category.internalName === categories[ index ].internalName ) {
            categories[ index ] = category;
            break;
        }
    }

    // Update search state
    updateSearchStateAtomicData( {
        ...searchState,
        isFacetSearch: true,
        categories: categories,
        categoriesExpandCollapseMap: modifiedCategoriesExpandCollapseMap,
        searchFilterMap: modifiedSearchFilterMap
    } );
};

export let setContextKey = function( key ) {
    contextKey = key;
};

let resetRecipeOnSharedData = ( sharedData ) => {
    let newSharedData = sharedData && sharedData.value ? { ...sharedData.getValue() } : sharedData;
    newSharedData.recipeTermToAdd = undefined;
    newSharedData.proximityRecipeIndexToUpdate = undefined;
    return newSharedData;
};
/* To navigate back to discovery sub panel
 * @param {Object} sharedData - shared data
 * @param {String} nextActiveView - Active view value
 */
export let navigateBackTo4GSubsetPanel = ( activeViewSharedData, sharedData, nextActiveView ) => {
    let newActiveViewSharedData = activeViewSharedData && activeViewSharedData.value ? { ...activeViewSharedData.getValue() } : {};

    newActiveViewSharedData.activeView = nextActiveView;
    let newSharedData = resetRecipeOnSharedData( sharedData );
    return { newViewSharedData: newActiveViewSharedData, sharedData: newSharedData };
};

/**
   * Internal function to processAppliedFiltersAndUpdateRecipe and recipe terms based on input filters
   * @param {object} data
   * @param {*} appliedFilters
   * @param {*} occContext
 */
function processAppliedFiltersAndUpdateRecipe( searchState,  appliedFilters, occContext ) {
    let pendingUpdates = true;

    //Iterate over all categories to find out what all Filters are specified
    for( var index in searchState.categories ) {
        var cat = searchState.categories[ index ];

        var filterValues;
        // create filter object
        switch ( cat.categoryType ) {
            case 'Attribute':
                //For 'Attribute' filter category with filter values, entry is created in the appliedFilters when user clicks on the filter value checkbox.
                //So no need to process those attribute filters again.
                var isFilterCategoryWithFilterValue;

                if( appliedFilters && appliedFilters.filterCategories ) {
                    isFilterCategoryWithFilterValue = _.filter( appliedFilters.filterCategories, function( tempCat ) {
                        return tempCat.internalName === cat.internalName;
                    } );
                }

                //Category not yet processed so create the SOA input for it if any modifications in value found
                if( isFilterCategoryWithFilterValue === undefined || isFilterCategoryWithFilterValue && isFilterCategoryWithFilterValue.length === 0 ) {
                    filterValues = applyAttributeFilter( cat );

                    if( filterValues ) {
                        if( appliedFilters === null || !appliedFilters ) {
                            appliedFilters = {};
                            appliedFilters.filterCategories = [];
                            appliedFilters.filterMap = {};
                        }
                        appliedFilters.filterCategories.push( filterValues[0].filterCategories );
                        appliedFilters.filterMap[ cat.internalName ] = getFilterMap( filterValues );
                    }
                }
                break;
        }
    }

    //Populate category search criteria in requestpref
    let categorysearchcriteria = appCtxService.getCtx( contextKey + '.categorysearchcriteria' );

    if( categorysearchcriteria ) {
        appCtxService.updatePartialCtx( contextKey + '.requestPref.categorysearchcriteria', categorysearchcriteria );
    }

    return { pendingUpdates, appliedFilters };
}

// apply recipe and save the recipe without PWA refresh
export let saveUpdatedRecipeWithoutPWARefresh = function( stateUpdater, recipeState, searchState, appliedFilters, occContext ) {
    let filters = processAppliedFiltersAndUpdateRecipe( searchState, appliedFilters, occContext );

    if ( filters.pendingUpdates ) {
        saveUpdatedRecipeInDelayMode( stateUpdater, recipeState, searchState, occContext, filters.appliedFilters, undefined );
        eventBus.publish( 'categoryValueChanged' );
    }
};

export let saveUpdatedPartitionRecipeWithoutPWARefresh = function( appliedFilters, updatedRecipe, stateUpdater, recipeState, searchState,  occContext ) {
    saveUpdatedRecipeInDelayMode( stateUpdater, recipeState, searchState, occContext, appliedFilters, updatedRecipe );
    eventBus.publish( 'categoryValueChanged' );
};

export let saveUpdatedPartitionRecipeWithPWARefresh = function( appliedFilters, updatedRecipe, stateUpdater, recipeState, searchState,  occContext ) {
    updateRecipeInAutoMode( stateUpdater, searchState, occContext, appliedFilters, updatedRecipe );
};

// This function is to persist recipe on subset and refresh the content of PWA with applied recipe terms
// This is for product design update case
function updateRecipeInAutoMode( updateAtomicData, searchState, occContext, appliedFilters, updatedRecipe ) {
    // publish event to update PWA and clear filter.
    var _onOccDataLoadedEvt = eventBus.subscribe( 'occDataLoadedEvent', function() {
        //After occurrences are loaded, we want to trigger getVisibleCommands SOA call.
        eventBus.publish( 'updateCommandContext' );
        eventBus.publish( 'partitionHierarchyPopup.updatePartitionData' );
        eventBus.unsubscribe( _onOccDataLoadedEvt );
    }, 'OccurrenceManagementStateHandler' );

    let updateSearchStateAtomicData = updateAtomicData.searchState;
    updateSearchStateAtomicData( { ...searchState, searchInProgress: true } );

    // update appliedFilters, clear existing selections and publish event to update PWA and clear filter.
    let occContextValue = {
        transientRequestPref: {
            retainTreeExpansionStates: true, // Retain expansion state on application of filter
            filterOrRecipeChange: true
        },
        pwaReset: true,
        appliedFilters: appliedFilters,
        updatedRecipe : updatedRecipe
    };

    occmgmtUtils.updateValueOnCtxOrState( '', occContextValue, occContext );
    eventBus.publish( 'categoryValueChanged' );
}

// Save the updated recipe in delay mode without refreshing the content
function saveUpdatedRecipeInDelayMode( updateAtomicData, recipeState, searchState, occContext, appliedFilters, updatedRecipe ) {
    updateRecipeInDelayedMode( updateAtomicData, recipeState, searchState, occContext, appliedFilters, updatedRecipe );
}


let updateRecipeInDelayedMode = function( updateAtomicData, recipeState, searchState, occContext, appliedFilters, updatedRecipe ) {
    let contextKey = occContext.viewKey;
    var value = {
        transientRequestPref: {
            updateRecipeOnly: [ 'true', occContext.rootElement.props.awb0UnderlyingObject.dbValues[0] ],
            retainTreeExpansionStates: true, // Retain expansion state on application of filter
            filterOrRecipeChange: true
        },
        updatedRecipe : updatedRecipe,
        appliedFilters : appliedFilters,
        recipe : recipeState.recipe
    };
    occmgmtUtils.updateValueOnCtxOrState( '', value, occContext );


    var selections = occContext.rootElement;
    var newProductUID = clientDataModel.getObject( occmgmtUtils.getProductContextForProvidedObject( selections ) ).props.awb0Product.dbValues[0];

    var treeLoadInput = {
        parentElement: newProductUID,
        startChildNdx: 0,
        displayMode: 'Tree',
        addAfter: true,
        loadIDs: {
            uid: occContext.currentState.uid
        }
    };

    var soaInput = occmgmtGetSvc.getDefaultSoaInput();
    soaInput.inputData.focusOccurrenceInput.element =  appCtxService.getCtx( 'selected' );

    let contextState = {
        context: contextKey,
        occContext: occContext.getValue()
    };

    let updateSearchStateAtomicData = updateAtomicData.searchState;
    updateSearchStateAtomicData( { ...searchState, searchInProgress: true } );

    return occmgmtGetSvc.getOccurrences( treeLoadInput, soaInput, contextState ).then(
        function( response ) {
            let occContextValue = { ...occContext.value };
            if( response.elementToPCIMap ) {
            // Get the map of elementToPCIMap
                var elementToPCIMap = {};
                for( var indx = 0; indx < response.elementToPCIMap[ 0 ].length; indx++ ) {
                    var key = response.elementToPCIMap[ 0 ][ indx ].uid;
                    var value = response.elementToPCIMap[ 1 ][ indx ].uid;
                    elementToPCIMap[ key ] = value;
                }
                // Update context with element to PCI map
                var elementToPCIMapCount = Object.keys( elementToPCIMap ).length;

                occContextValue.elementToPCIMap = elementToPCIMap;
                occContextValue.elementToPCIMapCount = elementToPCIMapCount;
            }

            var currentPci_Uid = occContextValue.currentState.pci_uid;
            var newPciUid = occmgmtUtils.getProductContextForProvidedObject( selections, occContextValue );
            if( newPciUid && newPciUid !== currentPci_Uid ) {
                // Update Subset node PCI
                let currentContext = _.get( appCtxService.ctx, contextKey );
                var vmCollection = currentContext.vmc;
                var ndx = _.findLastIndex( vmCollection.loadedVMObjects, function( vmo ) {
                    return vmo.uid === selections.uid;
                } );

                if( ndx > -1 ) {
                    vmCollection.loadedVMObjects[ ndx ].pciUid = newPciUid;
                }
                occContextValue.productContextInfo = clientDataModel.getObject( newPciUid );
                occContextValue.supportedFeatures = occmgmtStateHandler.getSupportedFeaturesFromPCI( occContextValue.productContextInfo );
            }

            occmgmtUtils.updateValueOnCtxOrState( '', occContextValue, occContext );
            var eventData = {};
            eventData.refreshLocationFlag = true;
            eventData.relations = '';
            eventData.forceReloadAceSWA = true;
            eventData.relatedModified = [];
            eventData.relatedModified[0] = occContextValue.pwaSelection[0];
            eventBus.publish( 'cdm.relatedModified', eventData );

            eventData = {};
            eventData.contextKey = contextKey;
            eventBus.publish( 'occDataLoadedEvent', eventData );

            // Fire Event to reset Partition Hierarch variables.
            eventBus.publish( 'partitionHierarchyPopup.updatePartitionData' );

            const eventData2 = {
                searchFilterCategories: response.filter.searchFilterCategories,
                searchFilterMap: response.filter.searchFilterMap,
                recipe: response.filter.recipe
            };
            eventBus.publish( 'modifySearchAndRecipeStateWithUpdatedFiltersInDelayMode', eventData2 );

            let occContextVal = { ...occContext.value };

            //Publish the event so that any views that are interested when the PWA contents are updated
            //due to filter/recipe change update as necessary. Currently, this will be used by 3D Viewer.
            //This event must not be published in case of Workset.
            if ( isWorksetOpen( occContextVal ) ) {
                eventBus.publish( 'filterOrRecipeChangedIn4G', {
                    viewToReact: contextKey
                } );
            }
        } );
};

/**
  * Function to apply subset filter and refresh PWA content with applied subset filter
  *
  * @param {Object} modifiedRecipe - Modified recipe terms to communicate to server
  */

export let saveUpdatedRecipeWithPWARefresh = function( updateAtomicData, searchState,  appliedFilters, occContext ) {
    let filters = processAppliedFiltersAndUpdateRecipe( searchState, appliedFilters, occContext );

    if ( filters.pendingUpdates ) {
        return updateRecipeInAutoMode( updateAtomicData, searchState, occContext, filters.appliedFilters, undefined );
    }
};

export let updatePartitionSchemeFacet = function( searchState, searchStateUpdater, categoryForFacetSearchInput, category ) {
    let modifiedSearchFilterMap = searchState.searchFilterMap;
    let updateSearchStateAtomicData = searchStateUpdater.searchState;
    category.filterValues = filterPanelService.getFiltersForCategory( category,
        searchState.searchFilterMap, undefined, searchState.colorToggle );

    category.numberOfFiltersShown = category.filterValues.length;
    category.expand = true;
    let modifiedCategoriesExpandCollapseMap = AwFilterPanelUtils.setCategoryExpandCollapseStateInSearchState( searchState.categoriesExpandCollapseMap, category.internalName, category.expand );
    category.isPopulated = Boolean( category.filterValues && ( _.isArray( category.filterValues ) && category.filterValues.length > 0 ||
        !_.isArray( category.filterValues ) ) );
    category.updateNumberOfFiltersShown = categoryForFacetSearchInput.startIndex > 0;
    category.facetSearchString = categoryForFacetSearchInput.facetSearchString;
    category.showFilterText = category.filterValues && category.filterValues.length > category.defaultFilterValueDisplayCount * 2 || categoryForFacetSearchInput.isServerSearch;

    // Update categories in search state
    let categories = searchState.categories;
    for( let index = 0; index < categories.length; index++ ) {
        if( category.internalName === categories[ index ].internalName ) {
            categories[ index ] = category;
            break;
        }
    }
    if( category.categoryType === 'Partition' && !_isSelectionFromBaseline() ) {
        category.type = 'ProximityFilter';
    } else {
        category.type = 'StringFilter';
    }
    // Update search state
    searchState.isFacetSearch = true;
    updateSearchStateAtomicData( { ...searchState, categories: categories, categoriesExpandCollapseMap: modifiedCategoriesExpandCollapseMap, searchFilterMap: modifiedSearchFilterMap } );
};

export default exports = {
    selectCategory,
    reloadSubsetPanelContent,
    getSubsetFilters,
    populateSubsetFilters,
    updateSelectionForProximity,
    performPostProcessingOnLoad,
    updateAceResetFlag,
    toggleRecipeOperator,
    updateContextOnRecipeUpdate,
    createInputFilters,
    toggleShowMore,
    updateSearchStateOnSubsetPanelLoad,
    processGetSubsetInfoSoaResponse,
    initializeSearchStateFromSoaResponse,
    updateFilterInfo,
    initialize,
    getRecipeStateFromSoa,
    getCategoryValue,
    clearRecipe,
    updateSharedActiveViewBasedOnPCI,
    updateCategoriesAfterFacetSearch,
    setContextKey,
    navigateBackTo4GSubsetPanel,
    saveUpdatedRecipeWithPWARefresh,
    saveUpdatedRecipeWithoutPWARefresh,
    updatePartitionSchemeFacet,
    modifySearchAndRecipeStateWithUpdatedFilters,
    saveUpdatedPartitionRecipeWithoutPWARefresh,
    saveUpdatedPartitionRecipeWithPWARefresh
};
