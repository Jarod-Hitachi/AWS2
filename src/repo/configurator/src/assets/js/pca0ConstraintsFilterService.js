// Copyright (c) 2024 Siemens

/**
 * Helper service for pca0ConstraintsFilterPanel
 *
 * @module js/pca0ConstraintsFilterService
 */

import appCtxSvc from 'js/appCtxService';
import cdm from 'soa/kernel/clientDataModel';
import { constants as veConstants } from 'js/pca0VariabilityExplorerConstants';
import eventBus from 'js/eventBus';
import localeService from 'js/localeService';
import modelPropertySvc from 'js/modelPropertyService';
import pca0CommonUtils from 'js/pca0CommonUtils';
import pca0Constants from 'js/Pca0Constants';
import _ from 'lodash';

/**
 *   Export APIs section starts
 */
let exports = {};

/**
 * Helper API to convert selected facet into the filter object
 * When feature facets are selected, this API would be used to convert selections into the filter values
 * @param {String} facetDisplayName filter facet display name
 * @param {String} facetInternalName filter facet internal name
 * @returns {Object} string type category filter value object
 */
const _getStringTypeCategoryFilterValue = ( facetDisplayName, facetInternalName ) => {
    return {
        searchFilterType: 'StringFilter',
        stringValue: facetInternalName,
        stringDisplayValue: facetDisplayName,
        startDateValue: '',
        endDateValue: '',
        startNumericValue: 0,
        endNumericValue: 0,
        count: 0,
        selected: true,
        startEndRange: '',
        colorValue: ''
    };
};

/**
 * Helper API to generate and return the chip from the active filters
 * @param {String} activeFilterMap category internal name vs filter facets map
 * @param {String} filterCategoryInternalName filter category internal name
 * @param {String} filterCategoryDisplayName filter category display name
 * @param {String} i18nSelectedString Selected localized string
 * @returns {Object}  Chip object generated form the active filters for the input category
 */
const _generateChipFromActiveFilters = ( activeFilterMap, filterCategoryInternalName, filterCategoryDisplayName, i18nSelectedString ) => {
    const categoryActiveFilters = _.get( activeFilterMap, filterCategoryInternalName );
    if( !_.isUndefined( categoryActiveFilters ) && !_.isEmpty( categoryActiveFilters ) ) {
        let filterCategoryChildChips = [];
        categoryActiveFilters.forEach( ( filter ) => {
            let childFacetChip = {
                chipType: 'BUTTON',
                uiIconId: 'miscRemoveBreadcrumb',
                labelDisplayName: filter.stringDisplayValue,
                labelInternalName: filter.stringValue
            };
            filterCategoryChildChips.push( childFacetChip );
        } );
        if( _.size( filterCategoryChildChips ) === 1 ) {
            let filterCategoryChipName = filterCategoryDisplayName + ': ' + filterCategoryChildChips[ 0 ].labelDisplayName;
            return {
                chipType: 'BUTTON',
                uiIconId: 'miscRemoveBreadcrumb',
                labelDisplayName: filterCategoryChipName,
                labelInternalName: filterCategoryInternalName,
                children: []
            };
        } else if( _.size( filterCategoryChildChips ) > 1 ) {
            let filterCategoryChipName = filterCategoryDisplayName + ': ' + categoryActiveFilters.length + ' ' + i18nSelectedString;
            return {
                chipType: 'BUTTON',
                uiIconId: 'miscRemoveBreadcrumb',
                labelDisplayName: filterCategoryChipName,
                labelInternalName: filterCategoryInternalName,
                children: filterCategoryChildChips
            };
        }
    }
    // Return an empty object if no active filters for the category
    return {};
};

/**
 * Helper API to convert the category received in the SOA response to the category needed for the AwStringFilterCategory component
 * @param {String} category category object received from the performSearchViewModel5 SOA response
 * @returns {Object} category object
 */
const _convertSoaOutputCategoryToStringFilterCategory = ( category ) => {
    return {
        internalName: category.internalName,
        defaultFilterValueDisplayCount: category.defaultFilterValueDisplayCount,
        type: 'StringFilter',
        filterValues: [],
        hasMoreFacetValues: false,
        isServerSearch: false,
        showFilterText: false,
        filterLimitForCategory: 50
    };
};

/**
 * Helper API to generate the active filters map from the categories
 * @param {String} categories array of categories
 * @returns {Object} active filters map ( category internal name vs selected filter facets)
 */
const _getActiveFilterMap = ( categories ) => {
    let activeFilterMap = {
        [ pca0Constants.FILTER_CONSTRAINTS.CONSTRAINT_TYPE_FILTER_CATEGORY_INTERNAL_NAME ]: [],
        [ pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME ]: []
    };
    for( const [ , value ] of Object.entries( categories ) ) {
        if( value ) {
            let filters = [];
            if( value.filterValues && value.filterValues.length > 0 ) {
                value.filterValues.forEach( ( val ) => {
                    if( val.selected.dbValue ) {
                        let filter = {
                            searchFilterType: 'StringFilter',
                            stringValue: val.internalName,
                            stringDisplayValue: val.name
                        };
                        filters.push( filter );
                    }
                } );
                activeFilterMap[ value.internalName ] = filters;
            }
        }
    }
    return activeFilterMap;
};
/**
 * Helper API returns the default features filter category object
 * It checks the categories in the active filter map which has selected filters
 * @param {Object} activeFilterMap features filter category object
 * @returns {Object} Object containing the count of active filter categories
 */
const _getActiveFilterCount = ( activeFilterMap ) => {
    const numberOfActiveFilterCategories = _.isEmpty( activeFilterMap ) ? 0 : _.filter( activeFilterMap, val => Array.isArray( val ) && val.length > 0 ).length;
    return {
        dbValues: [ numberOfActiveFilterCategories ]
    };
};

/**
 * Return input view name as active component to be set for navigation
 * @param {String} categoryName view name
 * @param {String} categoryValues view name
 * @returns {Object} default features filter category object
 */
const _convertSoaOutputFilterFacetsToFilterValues = ( categoryName, categoryValues ) => {
    let filterValues = [];
    categoryValues.forEach( categoryValue => {
        let filterValue = {};
        filterValue.categoryName = categoryName;
        filterValue.internalName = categoryValue.stringValue;
        filterValue.name = categoryValue.stringDisplayValue;
        filterValue.count = categoryValue.count;
        filterValue.autoFocus = false;
        filterValue.selected = modelPropertySvc.createViewModelProperty( {
            displayName: filterValue.name,
            type: 'BOOLEAN',
            isRequired: 'false',
            isEditable: 'true',
            dbValue: categoryValue.selected,
            dispValue: filterValue.name,
            labelPosition: 'PROPERTY_LABEL_AT_RIGHT'
        } );
        filterValue.showCount = filterValue.count;
        filterValues.push( filterValue );
    } );
    return filterValues;
};

/**
 * Helper API to compare the active filters with the applied filters
 * If the applied filters are same as active filters disable the Filter button
 * @param {String} activeFiltersInfo active filters map
 * @param {String} appliedFiltersInfo applied filters map
 * @returns {boolean} true if the applied filters and active filters are same
 */
const _areActiveFiltersAndAppliedFiltersSame = ( activeFiltersInfo, appliedFiltersInfo ) => {
    const activeFilterMap = activeFiltersInfo.activeFilterMap;
    const appliedFilterMap = appliedFiltersInfo.appliedFilterMap;
    const activeFilterCategoryNames = Object.keys( activeFilterMap );
    for( let filterCategoryName of activeFilterCategoryNames ) {
        const activeFilterFacetsForCategory = activeFilterMap[ filterCategoryName ].map( item => item.stringValue ).sort();
        const appliedFilterFacetsForCategory = appliedFilterMap[ filterCategoryName ].map( item => item.stringValue ).sort();

        if( activeFilterFacetsForCategory.length !== appliedFilterFacetsForCategory.length ) {
            return false;
        }

        for( let i = 0; i < activeFilterFacetsForCategory.length; i++ ) {
            if( activeFilterFacetsForCategory[ i ] !== appliedFilterFacetsForCategory[ i ] ) {
                return false;
            }
        }
    }
    return true;
};

/**
 * Whenever the feature selections are updated, list box selections data need to be updated to sync the selections
 * Helper API to convert selected feature data into the list box selections data
 * @param {Object} activeFilterFacets selected features facets data
 * @returns {Object} feature list box selections data
 */
const _getFeatureListSelectionsFromActiveFeatureFilterFacets = ( activeFilterFacets ) => {
    // Iterate over active feature filter facets and collect the uids into dbValue and display names into displayValues array respectively
    let dbValue  = _.map( activeFilterFacets, 'stringValue' );
    let displayValues  = _.map( activeFilterFacets, 'stringDisplayValue' );
    let uiValue = displayValues.join( ',' );
    return {
        dbValue : dbValue,
        displayValues: displayValues,
        uiValue : uiValue
    };
};


/**
 * Update shared searchState atomic data object with Constraint Type filter category and its facets
 * @param {Object} soaResponse response of the performSearchViewModel5 SOA
 * @param {Object} searchData searchState atomic data
 */
export let processOutput = ( soaResponse, searchData ) => {
    if( !_.isUndefined( soaResponse ) ) {
        const newSearchData = { ...searchData.getValue() };
        let constraintTypeFilters = _.get( soaResponse.searchFilterMap, pca0Constants.FILTER_CONSTRAINTS.CONSTRAINT_TYPE_FILTER_CATEGORY_INTERNAL_NAME );
        if( !_.isUndefined( constraintTypeFilters ) && !_.isEmpty( constraintTypeFilters, soaResponse.searchFilterCategories ) ) {
            // Get Filter Values for the Constraint Type Category
            let constraintTypeFilterValues = _convertSoaOutputFilterFacetsToFilterValues( pca0Constants.FILTER_CONSTRAINTS.CONSTRAINT_TYPE_FILTER_CATEGORY_INTERNAL_NAME, constraintTypeFilters );
            // Get the Constraint Type String Filter Category
            let constraintTypeFilterCategory = _convertSoaOutputCategoryToStringFilterCategory( soaResponse.searchFilterCategories[ 0 ] );
            // Show category search filter box when filter facets number is greater than default count
            if( constraintTypeFilterValues.length > constraintTypeFilterCategory.defaultFilterValueDisplayCount * 2 ) {
                constraintTypeFilterCategory.showFilterText = true;
            }
            // Update the constraint type category data in searchState atomic object
            constraintTypeFilterCategory.filterValues = constraintTypeFilterValues;
            newSearchData.constraintTypeFilterCategory = constraintTypeFilterCategory;
        }
        // Do not make the SOA call to get constraint type filter category data again, use the cached information in the searchState
        newSearchData.constraintTypeFilterCategory.isPopulated = true;
        // No active filters when panel is opened first time
        newSearchData.activeFiltersInfo = {
            featureSearchType: 'search_either_in_subject_or_condition',
            searchOperationType: 'or',
            activeFilterMap: {
                [ pca0Constants.FILTER_CONSTRAINTS.CONSTRAINT_TYPE_FILTER_CATEGORY_INTERNAL_NAME ]: [],
                [ pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME ]: []
            }
        };
        // No applied filters when we open panel for very first time
        newSearchData.appliedFiltersInfo = {
            featureSearchType: 'search_either_in_subject_or_condition',
            searchOperationType: 'or',
            appliedFilterMap: {
                [ pca0Constants.FILTER_CONSTRAINTS.CONSTRAINT_TYPE_FILTER_CATEGORY_INTERNAL_NAME ]: [],
                [ pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME ]: []
            }
        };
        // Update the panel collapsed state, Type Panel should be expanded and features panel to be collapsed
        newSearchData.constraintTypeFilterCategory.panelCollapsedState = false;
        newSearchData.enableApplyFilter = false;
        newSearchData.pca0ConstraintsFilterCount = {
            dbValues: [ 0 ]
        };
        searchData.update( newSearchData );
    }
};

/**
 * Cache the Constraint Type filter category and constraint type filter facets
 * This will avoid a SOA call if 'Filter Constraints' panel is reopened in Constraints view
 * @param {Object} response response of the performSearchViewModel5 SOA which holds filter categories and its facets data
 * @param {Object} eventData Contains required data like searchState atomic data and dialogOptions
 */
export let cacheFilterCategoriesAndOpenDialog = ( response, eventData ) => {
    const commandContext = { ...eventData.commandContext };
    // Update the searchState atomic data with filter category and facets
    exports.processOutput( response, commandContext.searchState );
    exports.openConstraintsFilterPanel( { commandContext: commandContext, commandId: 'Pca0ConstraintsFilterPanel' } );
};

/**
 * Get performSearchViewModel5 SOA input to get only constraint type filter categories and its facets
 * @returns {Object} Input for the performSearchViewModel5 SOA
 */
export let getFilterCategoryAndFacetsInput = () => {
    const configuratorCtx = _.get( appCtxSvc, 'ctx.' + veConstants.CONFIG_CONTEXT_KEY );
    const perspective = _.get( configuratorCtx, 'configPerspective' );
    return {
        configPerspective: perspective.uid,
        fetchFilterCategoryAndFacets: 'true'
    };
};

/**
 * Get performSearchViewModel5 SOA input required to get only the feature facets for Features filter category
 * When we first expand the Features filter category panel, this input will be required to fetch feature facets
 * @returns {Object} Input for the performSearchViewModel5 SOA
 */
export let getPerformFacetSearchInput = () => {
    const configuratorCtx = _.get( appCtxSvc, 'ctx.' + veConstants.CONFIG_CONTEXT_KEY );
    const perspective = _.get( configuratorCtx, 'configPerspective' );
    return {
        configPerspective: perspective.uid,
        categoryForFacetSearch: pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME
    };
};

/**
 * Checks if searchState.constraintTypeFilterCategory is empty and call SOA to fetch 'Constraint Type' filter category and its facets
 *        else use them to open dialog
 * Open 'Filter Constraint' panel
 * Build subPanelContext.searchState with relevant information to initialize sub-components
 * @param {Object} input - CommandContext info container for opening Dialog
 */
export let openConstraintsFilterPanel = ( input ) => {
    let { commandContext } = input;
    let searchState = commandContext.searchState.getValue();
    const { dialogAction } = commandContext;
    // Check the type category info is already populated or not, if not perform SOA call and cache the category data
    // Use the cached data for subsequent calls
    commandContext = {
        searchState : commandContext.searchState,
        dialogAction : commandContext.dialogAction
    };
    if( !searchState.constraintTypeFilterCategory.isPopulated ) {
        eventBus.publish( 'Pca0ConstraintsFilter.fetchConstraintFilterCategoriesAndFacets', { commandContext } );
    } else {
        let options = {
            view: input.commandId,
            placement: 'left',
            push: true,
            global: true,
            parent: '.aw-layout-workarea',
            width: 'MEDIUM',
            height: 'FULL',
            subPanelContext: { ...commandContext },
            isCloseVisible: false
        };
        dialogAction.show( options );
    }
};
/**
 * Update the featuresFilterCategory in the searchState atomic data with the selected features facets from the check-box list
 * @param {Object} featureNamesList - List of selected features in the features list-box
 * @param {Object} searchState - searchState atomic object to be updated
 */
export let selectFeatureFacetsFromFeaturesList = ( featureNamesList, searchState ) => {
    let featuresCategoryValues = [];
    for( let index = 0; index < featureNamesList.dbValue.length; index++ ) {
        let uid = featureNamesList.dbValue[ index ];
        let displayName = featureNamesList.displayValues[ index ];
        let categoryValue = _getStringTypeCategoryFilterValue( displayName, uid );
        featuresCategoryValues.push( categoryValue );
    }
    // Update the selected features from list into the search state atomic data
    let newSearchState = { ...searchState.getValue() };
    let currentSelectedFilterValues = _convertSoaOutputFilterFacetsToFilterValues( pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME, featuresCategoryValues );
    newSearchState.featuresFilterCategory.filterValues = currentSelectedFilterValues;
    const activeFilterMap = _getActiveFilterMap( [ newSearchState.constraintTypeFilterCategory, newSearchState.featuresFilterCategory ] );
    newSearchState.activeFiltersInfo.activeFilterMap = activeFilterMap;
    newSearchState.enableApplyFilter = !_areActiveFiltersAndAppliedFiltersSame( newSearchState.activeFiltersInfo, newSearchState.appliedFiltersInfo );
    const configuratorExplorerLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorExplorerMessages' );
    const configuratorLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorMessages' );
    newSearchState.featuresFilterChipData = _generateChipFromActiveFilters( newSearchState.activeFiltersInfo.activeFilterMap, pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME,
        configuratorExplorerLocaleTextBundle.familiesAndFeatures, configuratorLocaleTextBundle.selected );
    searchState.update( newSearchState );
};

/**
 * Get the feature facets from the performSearchViewModel5 SOA response for features filter category
 * These facets info is cached into the searchState
 * These feature facet values are shown as check-box list of feature facets
 * @param { Object } response - performSearchViewModel5 SOA response
 * @param { Object } searchData - performSearchViewModel5 SOA response
 */
export let cacheFeaturesFilterCategoryDataAfterFacetSearch = ( response, searchData ) => {
    if( !_.isUndefined( response ) ) {
        let featureFacetValues = [];
        let featuresFilterCategory = {
            internalName: pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME,
            displayName: 'Features',
            defaultFilterValueDisplayCount: 5,
            type: 'StringFilter'
        };
        let featuresAwStringFilterCategory = _convertSoaOutputCategoryToStringFilterCategory( featuresFilterCategory );
        if( !_.isUndefined( response.searchFilterMap ) ) {
            let soaResponseFilterValues = response.searchFilterMap[ pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME ];
            if( !_.isUndefined( soaResponseFilterValues ) && !_.isEmpty( soaResponseFilterValues ) ) {
                soaResponseFilterValues.forEach( filterValue => {
                    let featureFacetValue = {};
                    featureFacetValue.propDisplayValue = filterValue.stringDisplayValue;
                    featureFacetValue.propInternalValue = filterValue.stringValue;
                    featureFacetValues.push( featureFacetValue );
                } );
            }
        }
        let newSearchData = { ...searchData.getValue() };
        newSearchData.featuresFilterCategory = featuresAwStringFilterCategory;
        newSearchData.featuresFilterCategory.isPopulated = true;
        newSearchData.featuresFilterCategory.panelCollapsedState = true;
        const uniqueFeatureFacetValues = _.uniqBy( featureFacetValues, 'propDisplayValue' );
        newSearchData.featuresFilterCategory.featureFacetValues = uniqueFeatureFacetValues;
        searchData.update( newSearchData );
    }
};

/** Update the searchState atomic object with the selected categories and its facets when filter button is clicked
 * activeFilterMap in search state is used to send filter panel selections to the Constraints Provider va performSearchViewModel5 SOA
 * Active filters are passed through searchFilterMap6 field of search input
 * @param { Object } searchState searchState atomic object
 */
export let updateInputFiltersSearchMapAndFilterConstraints = ( searchState ) => {
    let newSearchState = { ...searchState.getValue() };
    newSearchState.pca0ConstraintsFilterCount = _getActiveFilterCount( newSearchState.activeFiltersInfo.activeFilterMap );
    // Cache applied filter information
    newSearchState.appliedFiltersInfo.appliedFilterMap = newSearchState.activeFiltersInfo.activeFilterMap;
    newSearchState.appliedFiltersInfo.searchOperationType = newSearchState.activeFiltersInfo.searchOperationType;
    newSearchState.appliedFiltersInfo.featureSearchType = newSearchState.activeFiltersInfo.featureSearchType;
    // Disable Apply Filter button
    newSearchState.enableApplyFilter = false;
    newSearchState.isFilterApplied = true;
    searchState.update( newSearchState );
    return newSearchState;
};

/**
 * Return input view name as active component to be set for navigation
 * @param {String} subView view name
 * @returns {String} active view
 */
export let setActiveView = subView => {
    return subView;
};

/** Update the searchState atomic object with the selected features from the internavigating Feature Selector Panel
 * activeFilterMap in search state is used to send filter panel selections to the Constraints Provider
 * Active filters are passed through searchFilterMap6 field of search input
 * Features selected from the grid should be displayed in the features list, prepare the selections data and return
 * @param { Object } searchState searchState atomic object
 * @param { Object } eventData eventData with Feature Selector Panel selection data
 * @returns { Object } Feature list selections data
 */
export let selectFeatureFacetsFromVariabilityPickerSubPanel = ( searchState, eventData ) => {
    // Filter only features and families from the selection
    const newSearchState = { ...searchState.getValue() };
    const selectedData = [ ...newSearchState.selectedVariability.vmoSelected, ...newSearchState.selectedVariability.userSelectionsPickAndChooseGrid ];
    const cachedFeatures = newSearchState.featuresFilterCategory.featureFacetValues;
    let featuresCategoryValues = [];
    let featuerUids = [];
    selectedData.forEach( ( vmo ) => {
        let featureFacetDisplayName = '';
        if( _.isString( vmo ) ) {
            //userSelectionsPickAndChooseGrid contains only uids of features selected from the grid
            //vmoSelected contains the selected features VMO
            if( featuerUids.indexOf( vmo ) === -1 ) {
                for( let feature of cachedFeatures ) {
                    if( feature.propInternalValue === vmo ) {
                        vmo = { uid: feature.propInternalValue, propDisplayValue: feature.propDisplayValue };
                        featureFacetDisplayName = feature.propDisplayValue;
                        break;
                    }
                }
            }
        } else if( !vmo.isFamily && _.intersection( pca0Constants.CFG_FAMILY_FEATURES_TYPES, vmo.modelType.typeHierarchyArray ).length > 0 ) {
            let familyVMO = cdm.getObject( vmo.parentUID );
            const [ featureParentName ] = familyVMO.props.object_string.dbValues;
            featureFacetDisplayName = vmo.displayName + ' (' + featureParentName + ')';
        } else if( _.intersection( pca0Constants.CFG_FAMILY_FEATURES_TYPES, vmo.modelType.typeHierarchyArray ).length > 0 ) {
            featureFacetDisplayName = vmo.displayName;
        }
        if ( !_.isString( vmo ) && vmo ) {
            let categoryValue = _getStringTypeCategoryFilterValue( featureFacetDisplayName, vmo.uid );
            featuresCategoryValues.push( categoryValue );
            featuerUids.push( vmo.uid );
        }
    } );

    let currentSelectedFilterValues = _convertSoaOutputFilterFacetsToFilterValues( pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME, featuresCategoryValues );
    newSearchState.featuresFilterCategory.filterValues = currentSelectedFilterValues;
    const activeFilterMap = _getActiveFilterMap( [ newSearchState.constraintTypeFilterCategory, newSearchState.featuresFilterCategory ] );
    newSearchState.activeFiltersInfo.activeFilterMap = activeFilterMap;
    newSearchState.enableApplyFilter = !_areActiveFiltersAndAppliedFiltersSame( newSearchState.activeFiltersInfo, newSearchState.appliedFiltersInfo );
    const configuratorExplorerLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorExplorerMessages' );
    const configuratorLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorMessages' );
    newSearchState.featuresFilterChipData = _generateChipFromActiveFilters( newSearchState.activeFiltersInfo.activeFilterMap, pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME,
        configuratorExplorerLocaleTextBundle.familiesAndFeatures, configuratorLocaleTextBundle.selected );
    searchState.update( newSearchState );

    // Return the feature list selections data to update the pick and choose grid selections into the features list
    let activeFeatureFilterFacets = activeFilterMap[pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME];
    let featureListSelections = _getFeatureListSelectionsFromActiveFeatureFilterFacets( activeFeatureFilterFacets );
    return {
        dbValue : featureListSelections.dbValue,
        displayValues : featureListSelections.displayValues,
        uiValue : featureListSelections.uiValue
    };
};

/** Select filter call back action API.
 * Whenever the facet is selected or deselected this call back action will be called.
 * Generate the active filters map and update the chip for selected category
 * @param { Object } filter selected filter facet
 * @param { Object } category selected category
 * @param { Object } searchState search state atomic data
 */
export let updateSearchStateAfterFilterAction = ( filter, category, searchState ) => {
    let newSearchState = { ...searchState.getValue() };
    // Generate the active filters map
    const activeFilterMap = _getActiveFilterMap( [ newSearchState.constraintTypeFilterCategory, newSearchState.featuresFilterCategory ] );
    newSearchState.activeFiltersInfo.activeFilterMap = activeFilterMap;
    newSearchState.enableApplyFilter = !_areActiveFiltersAndAppliedFiltersSame( newSearchState.activeFiltersInfo, newSearchState.appliedFiltersInfo );
    // Update chips for features filter category
    const configuratorExplorerLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorExplorerMessages' );
    const configuratorLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorMessages' );
    newSearchState.featuresFilterChipData = _generateChipFromActiveFilters( newSearchState.activeFiltersInfo.activeFilterMap, pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME,
        configuratorExplorerLocaleTextBundle.familiesAndFeatures, configuratorLocaleTextBundle.selected );
    // Update chips for constraint type filter category
    newSearchState.typesFilterChipData = _generateChipFromActiveFilters( newSearchState.activeFiltersInfo.activeFilterMap, pca0Constants.FILTER_CONSTRAINTS.CONSTRAINT_TYPE_FILTER_CATEGORY_INTERNAL_NAME,
        configuratorExplorerLocaleTextBundle.constraintType, configuratorLocaleTextBundle.selected );
    searchState.update( newSearchState );

    // Publish event to update the features list with current selections
    if( category.internalName === pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME ) {
        eventBus.publish( 'Pca0ConstraintsFilterPanel.updateFeaturesListSelections', {} );
    }
};

/**
 * Update the collapsed state of the constraint type filter category
 * @param {String} searchState search state atomic data
 * @param {String} isCollapsed panel collapsed state (true/false)
 */
export let toggleConstraintTypeCategoryPanelState = ( searchState, isCollapsed ) => {
    let newSearchState = { ...searchState.getValue() };
    newSearchState.constraintTypeFilterCategory.panelCollapsedState = isCollapsed;
    searchState.update( newSearchState );
};

/**
 * Update the collapsed state of the features filter category
 * @param {String} searchState search state atomic data
 * @param {String} isCollapsed panel collapsed state (true/false)
 */
export let updateFeaturePanelCollapsedState = ( searchState, isCollapsed ) => {
    let newSearchState = { ...searchState.getValue() };
    newSearchState.featuresFilterCategory.panelCollapsedState = isCollapsed;
    searchState.update( newSearchState );
};

/** Remove the chips for features filter category
 * Check the type of chip to be removed, if its parent chip then clear all selections for features facets
 * If chip to be removed is facet, then update the parent chip with the respective child count
 * @param { Object } chipToRemove selected filter facet
 * @param { Object } searchState search state atomic data
 * @returns { Object } Updated list box selections data
 */
export let removeFeaturesFilter = ( chipToRemove, searchState ) => {
    let newSearchState = { ...searchState.getValue() };
    if( chipToRemove.labelInternalName === pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME ) {
        newSearchState.featuresFilterCategory.filterValues.forEach( filterValue => {
            filterValue.selected.dbValue = false;
            filterValue.selected.value = false;
            filterValue.selected.dbValues = [];
        } );
    } else {
        newSearchState.featuresFilterCategory.filterValues.forEach( filterValue => {
            if( filterValue.internalName === chipToRemove.labelInternalName ) {
                filterValue.selected.dbValue = false;
                filterValue.selected.value = false;
                filterValue.selected.dbValues = [];
            }
        } );
    }
    const activeFilterMap = _getActiveFilterMap( [ newSearchState.constraintTypeFilterCategory, newSearchState.featuresFilterCategory ] );
    newSearchState.activeFiltersInfo.activeFilterMap = activeFilterMap;
    newSearchState.enableApplyFilter = !_areActiveFiltersAndAppliedFiltersSame( newSearchState.activeFiltersInfo, newSearchState.appliedFiltersInfo );
    const configuratorExplorerLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorExplorerMessages' );
    const configuratorLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorMessages' );
    newSearchState.featuresFilterChipData = _generateChipFromActiveFilters( newSearchState.activeFiltersInfo.activeFilterMap, pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME,
        configuratorExplorerLocaleTextBundle.familiesAndFeatures, configuratorLocaleTextBundle.selected );
    searchState.update( newSearchState );

    // Return current list box selections
    let activeFeatureFilterFacets = newSearchState.activeFiltersInfo.activeFilterMap[pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME];
    let featureListSelections = _getFeatureListSelectionsFromActiveFeatureFilterFacets( activeFeatureFilterFacets );
    return {
        dbValue : featureListSelections.dbValue,
        displayValues : featureListSelections.displayValues,
        uiValue : featureListSelections.uiValue
    };
};

/** Remove the chips for constraint type filter category
 * Check the type of chip to be removed, if its parent chip then clear all selections for features facets
 * If chip to be removed is facet, then update the parent chip with the respective child count
 * @param { Object } chipToRemove selected filter facet
 * @param { Object } searchState search state atomic data
 */
export let removeConstraintTypesFilter = ( chipToRemove, searchState ) => {
    let newSearchState = { ...searchState.getValue() };
    if( chipToRemove.labelInternalName === pca0Constants.FILTER_CONSTRAINTS.CONSTRAINT_TYPE_FILTER_CATEGORY_INTERNAL_NAME ) {
        newSearchState.constraintTypeFilterCategory.filterValues.forEach( filterValue => {
            filterValue.selected.dbValue = false;
        } );
    } else {
        newSearchState.constraintTypeFilterCategory.filterValues.forEach( filterValue => {
            if( filterValue.internalName === chipToRemove.labelInternalName ) {
                filterValue.selected.dbValue = false;
            }
        } );
    }
    const activeFilterMap = _getActiveFilterMap( [ newSearchState.constraintTypeFilterCategory, newSearchState.featuresFilterCategory ] );
    newSearchState.activeFiltersInfo.activeFilterMap = activeFilterMap;
    newSearchState.enableApplyFilter = !_areActiveFiltersAndAppliedFiltersSame( newSearchState.activeFiltersInfo, newSearchState.appliedFiltersInfo );
    const configuratorExplorerLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorExplorerMessages' );
    const configuratorLocaleTextBundle = localeService.getLoadedText( 'ConfiguratorMessages' );
    newSearchState.typesFilterChipData = _generateChipFromActiveFilters( newSearchState.activeFiltersInfo.activeFilterMap, pca0Constants.FILTER_CONSTRAINTS.CONSTRAINT_TYPE_FILTER_CATEGORY_INTERNAL_NAME,
        configuratorExplorerLocaleTextBundle.constraintType, configuratorLocaleTextBundle.selected );
    searchState.update( newSearchState );
};

/** Clear all the chips (selections)
 * Clear all the chips and update the feature facet selections into the search state
 * Constraints table is updated after the clear filters action
 * @param { Object } searchState search state atomic data
 * @returns { Object } Updated feature list selections
 */
export let clearFilters = ( searchState ) => {
    let newSearchState = { ...searchState.getValue() };
    // Reset the chips information for both filter categories
    newSearchState.featuresFilterChipData = {};
    newSearchState.typesFilterChipData = {};
    // Deselect the constraint types when clear button is clicked
    newSearchState.constraintTypeFilterCategory.filterValues.forEach( filterValue => {
        filterValue.selected.dbValue = false;
    } );
    // Deselect the feature facet when clear button is clicked
    newSearchState.featuresFilterCategory.filterValues.forEach( filterValue => {
        filterValue.selected.dbValue = false;
        filterValue.selected.value = false;
        filterValue.selected.dbValues = [];
    } );
    // Update active filter map
    const activeFilterMap = _getActiveFilterMap( [ newSearchState.constraintTypeFilterCategory, newSearchState.featuresFilterCategory ] );
    newSearchState.activeFiltersInfo.activeFilterMap = activeFilterMap;
    newSearchState.pca0ConstraintsFilterCount = {
        dbValues: [ 0 ]
    };
    // Reset the applied filters to default
    newSearchState.appliedFiltersInfo.appliedFilterMap = {
        [ pca0Constants.FILTER_CONSTRAINTS.CONSTRAINT_TYPE_FILTER_CATEGORY_INTERNAL_NAME ]: [],
        [ pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME ]: []

    };
    newSearchState.enableApplyFilter = false;
    newSearchState.isFilterApplied = false;
    searchState.update( newSearchState );

    // Return empty feature list selections data as all filters are cleared
    return {
        dbValue : [],
        displayValues : [],
        uiValue : ''
    };
};

/**
 * Handle the selection change for featureSearchType (Subject/Condition/Either in Subject or Condition)
 * @param {String} searchState view name
 * @param {String} featureSearchType view name
 */
export let handleFeatureSearchTypeSelectionChange = ( searchState, featureSearchType ) => {
    let newSearchState = { ...searchState.getValue() };
    if( newSearchState.isFilterApplied ) {
        // Enable filter button only when filter is already applied and applied searchOperationType,featureSearchType are different than current
        let enableApplyFilter = featureSearchType !== newSearchState.appliedFiltersInfo.featureSearchType ||
            newSearchState.activeFiltersInfo.searchOperationType !== newSearchState.appliedFiltersInfo.searchOperationType;
        newSearchState.enableApplyFilter = enableApplyFilter;
    }
    newSearchState.activeFiltersInfo.featureSearchType = featureSearchType;
    searchState.update( newSearchState );
};

/**
 * Handle the selection change for searchOperationType (AND/OR) between multiple features
 * @param {String} searchState searchState atomic data
 * @param {String} searchOperationType view name
 */
export let handleAndOrSelectionChange = ( searchState, searchOperationType ) => {
    let newSearchState = { ...searchState.getValue() };
    newSearchState.activeFiltersInfo.searchOperationType = searchOperationType;
    if( newSearchState.isFilterApplied ) {
        // Enable filter button only when filter is already applied and applied searchOperationType,featureSearchType are different than current
        let enableApplyFilter = searchOperationType !== newSearchState.appliedFiltersInfo.searchOperationType ||
            newSearchState.activeFiltersInfo.featureSearchType !== newSearchState.appliedFiltersInfo.featureSearchType;
        newSearchState.enableApplyFilter = enableApplyFilter;
    }
    searchState.update( newSearchState );
};

/**
 * Scroll to bottom of aw-panel-body
 * When selections are updated for features filter category, the focus should be on recently added selections
 * This function gets the scroll element using class name and sets the scroll position to bottom
 */
export let scrollToBottom = () => {
    let awPanelBodyScrollElement = document.getElementsByClassName( 'aw-base-scrollPanel aw-panelBody flex-auto align-self-stretch sw-column' );
    if( awPanelBodyScrollElement.length > 0 ) {
        awPanelBodyScrollElement[ 0 ].scrollTo( 0, awPanelBodyScrollElement[ 0 ].scrollHeight );
    }
};

/**
 * Initialize Filter Constraints Panel with search state atomic data
 * @param {String} searchState searchState atomic data
 * @returns {Object} Info Container of active filters to initialize data and components in Settings Panel
 */
export let initializeConstraintsFilterPanel = ( searchState ) => {
    let newSearchState = { ...searchState.getValue() };
    let activeFiltersInfo = newSearchState.activeFiltersInfo;
    let activeFeatureFilterFacets = activeFiltersInfo.activeFilterMap[pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME];
    let featureListSelections = _getFeatureListSelectionsFromActiveFeatureFilterFacets( activeFeatureFilterFacets );
    return {
        filterBy: activeFiltersInfo.featureSearchType,
        featureOperator: activeFiltersInfo.searchOperationType,
        dbValue : featureListSelections.dbValue,
        displayValues : featureListSelections.displayValues,
        uiValue : featureListSelections.uiValue
    };
};

/**
 * Convert the active feature selections data into the list box selections
 * @param {String} searchState searchState atomic data
 * @returns {Object} Feature list selections
 */
export let getFeatureListSelections = ( searchState ) => {
    let newSearchState = { ...searchState.getValue() };
    let activeFeatureFilterFacets = newSearchState.activeFiltersInfo.activeFilterMap[pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME];
    let featureListSelections = _getFeatureListSelectionsFromActiveFeatureFilterFacets( activeFeatureFilterFacets );
    return {
        dbValue : featureListSelections.dbValue,
        displayValues : featureListSelections.displayValues,
        uiValue : featureListSelections.uiValue
    };
};

/**
 * Before opening the pick and choose panel, update the selections in selected variability atomic data
 * @param {String} searchState searchState atomic data
 */
export let setSelectionsInPickAndChooseGrid = ( searchState ) => {
    let newSearchState = { ...searchState.getValue() };
    newSearchState.selectedVariability.vmoSelected = [];
    newSearchState.selectedVariability.featureSelected = [];
    newSearchState.selectedVariability.modelsSelected = [];
    newSearchState.selectedVariability.familiesNotExpanded = [];
    // Get the existing selected feature uids and update it to selectedVariability (userSelectionsPickAndChooseGrid) atomic data passed to pick and choose grid
    // This ensures current selected features are also shown as selected in the pick and choose grid
    const activeFilterMap = _getActiveFilterMap( [ newSearchState.constraintTypeFilterCategory, newSearchState.featuresFilterCategory ] );
    newSearchState.selectedVariability.userSelectionsPickAndChooseGrid = _.map( activeFilterMap[pca0Constants.FILTER_CONSTRAINTS.FEATURES_FILTER_CATEGORY_INTERNAL_NAME], 'stringValue' );
    newSearchState.selectionData.selected = [];
    searchState.update( newSearchState );
};

export default exports = {
    processOutput,
    cacheFilterCategoriesAndOpenDialog,
    getFilterCategoryAndFacetsInput,
    getPerformFacetSearchInput,
    openConstraintsFilterPanel,
    selectFeatureFacetsFromFeaturesList,
    cacheFeaturesFilterCategoryDataAfterFacetSearch,
    updateInputFiltersSearchMapAndFilterConstraints,
    setActiveView,
    selectFeatureFacetsFromVariabilityPickerSubPanel,
    updateSearchStateAfterFilterAction,
    toggleConstraintTypeCategoryPanelState,
    updateFeaturePanelCollapsedState,
    removeFeaturesFilter,
    removeConstraintTypesFilter,
    clearFilters,
    handleFeatureSearchTypeSelectionChange,
    handleAndOrSelectionChange,
    scrollToBottom,
    initializeConstraintsFilterPanel,
    getFeatureListSelections,
    setSelectionsInPickAndChooseGrid
};
