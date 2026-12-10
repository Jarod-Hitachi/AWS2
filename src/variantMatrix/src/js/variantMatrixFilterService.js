/**
 * Union vs Intersection Filter Service
 *
 * @module js/variantMatrixFilterService
 */
import _ from 'lodash';
import eventBus from 'js/eventBus';
import appCtxSvc from 'js/appCtxService';
import filterPanelService from 'js/filterPanelService';
import vmCAService from 'js/variantMatrixColumnArrangeService';
import localStorage from 'js/localStorage';
import messageSvc from 'js/messagingService';
import localeSvc from 'js/localeService';

'use strict';
var exports = {};
var active_Filters = new Map();
var skuFilterAttributes = appCtxSvc.getCtx("preferences.VM_Product_Filter_Attribute");

export let addfiltersToCtx = function (data) {
    let filteractive = appCtxSvc.getCtx("searchResponseInfo.activeFilters");
    var searchFilterCategories = appCtxSvc.getCtx('searchResponseInfo.searchFilterCategories');//appCtxSvc.ctx.searchResponseInfo.searchFilterCategories;
    var pldataAvailable = appCtxSvc.getCtx('vmContext.PLDataLoaded'); //appCtxSvc.ctx.aceActiveContext.context.PLDataLoaded;
    var skudataAvailable = appCtxSvc.getCtx('vmContext.SKUHeaderLoaded');  //appCtxSvc.ctx.aceActiveContext.context.SKUHeaderLoaded;
    let filterType = localStorage.get( 'filterType' );
    if(filteractive === undefined && searchFilterCategories?.length > 0 ) {
        appCtxSvc.unRegisterCtx('searchResponseInfo.searchFilterCategories');
        searchFilterCategories = undefined;
    }
    
    getAndSetFilterTypeFromLocalStorage(data, filterType);

    if (pldataAvailable && skudataAvailable) {
        if(_.isEmpty(searchFilterCategories)) {
            active_Filters.clear();
            return getUnFilteredSearchCategories();
        } else {
            if(filterType === 'true' || filterType === true) {
                return filterCategories(filteractive, data);
            } else {
                data.atomicDataRef.filterState.setAtomicData({categories: searchFilterCategories});
                return searchFilterCategories;
            }
        }      
    }
}

/**
 * Adds a filter value to the list of filter values, updating the count for existing values or creating a new entry.
 * 
 * @param {string} value - The filter value to add.
 * @param {Map<string, number>} valueWithCount - A map tracking the count of each filter value.
 * @param {Object[]} filterValues - The list of filter values to update.
 * @returns {Object[]} - The updated list of filter values.
 *
 * @author : Ancy Mathai
 */
let setFilterValue = (value, valueWithCount, filterValues) => {
    let exist = false;
    for (let check = 0; check < filterValues.length; check++) {
        if (value === filterValues[check].stringValue) {
            filterValues[check].count++;
            exist = true;
            break;
        }
    }
    if (!exist) {
        filterValues.push({
            searchFilterType: 'StringFilter',
            stringValue: value,
            stringDisplayValue: _.isEmpty(value) ? 'Unassigned' : value,
            count: 1,
            selected: false
        });
    }
    valueWithCount.set(value, (valueWithCount.get(value) || 0) + 1);
    return filterValues;
}

/**
 * Retrieves the SKU header arrangement for operations.
 * 
 * This function fetches the SKU header arrangement from the `vmCAService` and removes any duplicate entries based on the 'uid' property.
 * 
 * @returns {Object[]} - An array of SKU header VMOs (View Model Objects) with unique 'uid' values.
 *
 * @author : Ancy Mathai
 */
let getSkuHeaders = () => {
    let skuHeaderVMOs = vmCAService.getSKUHeaderArrangementForOperations([]);
    // Remove duplicates based on the 'uid' property
    skuHeaderVMOs = skuHeaderVMOs.filter((obj, index, self) =>
        index === self.findIndex((t) => t.uid === obj.uid)
    );
    return skuHeaderVMOs;
}
    
/**
 * Retrieves the unfiltered search categories based on the SKU header arrangement.
 * 
 * This function generates the search filter categories and their corresponding values
 * by iterating through the SKU header arrangement. It populates the search filter
 * categories with the display name, internal name, and default filter value display
 * count. The function also keeps track of the count of each filter value and returns
 * the final list of search filter categories.
 * 
 * @returns {Object[]} - The array of search filter categories.
 *
 * @author : Ancy Mathai
 */
const getUnFilteredSearchCategories = () => {
    let skuHeaderVMOs = getSkuHeaders();
    if (_.isEmpty(skuHeaderVMOs)) return;
    let valueWithCount = new Map();
    const searchFilterCategories = [];
    const categoryValues = {};
    for (let fix = 0; fix < skuFilterAttributes.length; fix++) {
        let filterValues = [];
        let headerObj;
        let filterAttr = skuFilterAttributes[fix];
        for (let eachSkuHeaderVMO of skuHeaderVMOs) {
            headerObj = eachSkuHeaderVMO;
            if (!headerObj.props[filterAttr]) continue;
            let values = headerObj.props[filterAttr].displayValues ? headerObj.props[filterAttr].displayValues : headerObj.props[filterAttr].uiValues;
            
            if(_.isEmpty(values)) {
                filterValues = setFilterValue(values[0], valueWithCount, filterValues);
            } else {
                for (let check = 0; check < values.length; check++) {
                    let value = values[check];
                    filterValues = setFilterValue(value, valueWithCount, filterValues);
                } 
            }
        }
        if (headerObj.props[filterAttr]) {
            let dName = headerObj.props[filterAttr].propertyDescriptor.displayName;
            let internalName = headerObj.props[filterAttr].propertyDescriptor.name;
            searchFilterCategories.push({
                internalName: internalName,
                displayName: dName,
                defaultFilterValueDisplayCount: 10,
                type: "StringFilter"
            });
            _.set(categoryValues, internalName, filterValues);
        }
    }
    const inputForGetCategories = {
        searchFilterCategories: searchFilterCategories,
        categoryValues: categoryValues,
        colorToggle: false,
        showRange: false,
        skipUnpopulated: false,
        defaultFilterFieldDisplayCountFromSOA: searchFilterCategories.length
    };
    return filterPanelService.getCategories2(inputForGetCategories);
}

/**
 * Retrieves the filter type from local storage and updates the data object with the appropriate values.
 * 
 * If a filter type is found in local storage, it is set as the `dbValue` and `value` of the `data.filterType` object.
 * If no filter type is found in local storage, the `dbValue` and `value` of `data.filterType` are set to `false`, and the `filterType` is published to local storage as `false`.
 * 
 * @param {Object} data - The data object containing the `filterType` property.
 *
 * @author : Ancy Mathai
 */
let getAndSetFilterTypeFromLocalStorage = (data, filterType) => {
    // filterType union: false  intersection: true
    
    if( filterType) {
        data.dispatch( { path: 'data.filterType.dbValue', value: filterType } );
        data.dispatch( { path: 'data.filterType.value', value: filterType } );
    } else {
        data.dispatch( { path: 'data.filterType.dbValue', value: false } );
        data.dispatch( { path: 'data.filterType.value', value: false } );
        localStorage.publish( 'filterType', false);
    }
}

/**
 * Selects the type of filter to be used, either union or intersection.
 * 
 * This function updates the filter type in the application context and local storage,
 * and publishes events to notify other parts of the application about the change.
 * 
 * @param {Object} data - The data object containing the filter type information.
 *
 * @author : Ancy Mathai
 */
export const selectTypeOfFilter = (data) => {
    const filterActive = appCtxSvc.getCtx("searchResponseInfo.activeFilters");
    const filterType = filterActive ? localStorage.get('filterType') === data.filterType.value ? data.filterType.dbValue : data.filterType.value : data.filterType.dbValue;

    localStorage.publish('filterType', filterType);

    if (filterActive) {
        const localizedMessages = localeSvc.getLoadedText('variantMatrixMessages');
        eventBus.publish('matrixSublocation.viewModeChanged');
        messageSvc.showInfo(localizedMessages.changeFilterType);
        appCtxSvc.unRegisterCtx("searchResponseInfo.activeFilters");
        appCtxSvc.unRegisterCtx("searchResponseInfo.searchFilterCategories");
    }

    data.atomicDataRef.filterState.setAtomicData({ categories: getUnFilteredSearchCategories() });
};

/**
 * Filters the search categories based on the active filters.
 *
 * @param {Object[]} filteractive - An array of active filters, each with a `categoryName` and `internalName` property.
 * @param {Object} data - The data object containing the filter state.
 * @returns {Object[]} - The filtered array of search categories.
 *
 * @author : Ancy Mathai
 */
const filterCategories = (filteractive, data) => {
    const searchFilterCategories = getUnFilteredSearchCategories();
    const categories = [...searchFilterCategories];
    let skus = getSkuHeaders();

    let filterValuesMap = new Map();

    if (filteractive) {
        const filteredSkus = skus.filter(sku => {
            return filteractive.every(filter => {
                const category = categories.find(category => category?.internalName === filter?.categoryName);
                if (!category) return false;

                const filterVal = category.filterValues.find(filterVal => filterVal?.internalName === filter?.internalName);
                if (!filterVal) return false;

                filterVal.selected.dbValue = true;
                filterVal.selected.value = true;

                let skuValues = sku.props[filter.categoryName]?.uiValues || [];
                if (_.isEmpty(skuValues)) return filter.name === 'Unassigned';
                else return skuValues.some(skuValue => skuValue === filter.internalName);
            });
        });

        categories.forEach(category => {
            category.filterValues.forEach(filter => {
                filterValuesMap = updateFilterValuesMap(filter, filteredSkus, category, filterValuesMap);
            });
        });
    }

    const selectedFilters = filteractive === undefined ? getUnFilteredSearchCategories() : categories;
    data.atomicDataRef.filterState.setAtomicData({ categories: selectedFilters });
    return selectedFilters;
};

/**
 * Updates the filter values map based on the filtered SKUs and the current category.
 *
 * @param {Object} filter - The filter object with `internalName` and `name` properties.
 * @param {Object[]} filteredSkus - An array of filtered SKU header VMOs.
 * @param {Object} category - The category object with `internalName` and `filterValues` properties.
 * @param {Map<string, Object[]>} filterValuesMap - The map of filter values, keyed by category internal name.
 * @returns {Map<string, Object[]>} - The updated filter values map.
 *
 * @author : Ancy Mathai
 */
const updateFilterValuesMap = (filter, filteredSkus, category, filterValuesMap) => {
    filteredSkus.forEach(filteredSku => {
        if (filteredSku.props[category.internalName].propertyDescriptor.name === category.internalName) {
            let values = filteredSku.props[category.internalName].uiValues;
            if (_.isEmpty(values)) {
                if (filter.name === 'Unassigned') addFilterToMap(filter, category, filterValuesMap);
            } else {
                if (values.includes(filter.internalName)) addFilterToMap(filter, category, filterValuesMap);
            }
        }
    });
    return filterValuesMap;
};

/**
 * Adds a filter to the filter values map for the given category.
 *
 * @param {Object} filter - The filter object with `internalName` and `name` properties.
 * @param {Object} category - The category object with `internalName` and `filterValues` properties.
 * @param {Map<string, Object[]>} filterValuesMap - The map of filter values, keyed by category internal name.
 * @returns {Map<string, Object[]>} - The updated filter values map.
 *
 * @author : Ancy Mathai
 */
const addFilterToMap = (filter, category, filterValuesMap) => {
    const categoryFilters = filterValuesMap.get(category.internalName) || [];
    const existingFilter = categoryFilters.find(f => f.name === filter.name);

    if (!existingFilter) {
        categoryFilters.push(filter);
        filterValuesMap.set(category.internalName, categoryFilters);
        category.filterValues = categoryFilters;
    }

    return filterValuesMap;
};

/**
 * Filters the SKU header VMOs based on the provided filter values. 
 *
 * @param {Object[]} filterValuesArray - An array of filter values, each with a `categoryName` and `internalName` property.
 * @param {Object[]} skuHeaderVMOs - An array of SKU header VMOs to be filtered.
 * @returns {Object[]} - The filtered array of SKU header VMOs.
 *
 * @author : Ancy Mathai
 */
const filterSkuHeadersForIntersection = (filterValuesArray, skuHeaderVMOs) => {
    const filteredSkuHeaderVMOs = [];

    outer: for (let eachSkuHeaderVMO of skuHeaderVMOs) {
        for (let eachFilterValue of filterValuesArray) {
            const categoryName = eachFilterValue.categoryName;
            const internalName = eachFilterValue?.internalName || eachFilterValue.name;
            let sourceValues = eachSkuHeaderVMO.props[categoryName]?.uiValues;

            if (!sourceValues) continue outer;

            if (sourceValues.length === 0 || sourceValues[0] === '') {
                if (internalName === 'Unassigned') {
                    sourceValues = 'Unassigned';
                }
            }

            if (!sourceValues.includes(internalName)) {
                continue outer;
            }
        }
        // all filter values matched
        filteredSkuHeaderVMOs.push(eachSkuHeaderVMO);
    }
    return filteredSkuHeaderVMOs;
};


/**
 * Filters the SKU header VMOs based on the provided filter values, returning a new array of filtered SKU header VMOs.
 *
 * @param {Object[]} filterValuesArray - An array of filter values, each with a `categoryName` and `internalName` or `name` property.
 * @param {Object[]} skuHeaderVMOs - An array of SKU header VMOs to be filtered.
 * @returns {Object[]} - The filtered array of SKU header VMOs.
 * 
 * @author : Ancy Mathai
 */
const filterSkuHeadersForUnion = (filterValuesArray, skuHeaderVMOs) => {
    const filteredSkuHeaderVMOs = [];

    for (let eachSkuHeaderVMO of skuHeaderVMOs) {
        for (let eachFilterValue of filterValuesArray) {
            const categoryName = eachFilterValue.categoryName;
            const internalName = eachFilterValue?.internalName || eachFilterValue.name;
            let sourceValues = eachSkuHeaderVMO.props[categoryName]?.uiValues;

            if (sourceValues.length === 0 || sourceValues[0] === '') {
                if (internalName === 'Unassigned') {
                    sourceValues = 'Unassigned';
                }
            }

            if (sourceValues.includes(internalName)) {
                filteredSkuHeaderVMOs.push(eachSkuHeaderVMO);
            }
        }
        
    }
    return filteredSkuHeaderVMOs;
};

/**
 * Sets the SKU header arrangement after filter discard based on the specified mode and filter values.
 *
 * @param {string} mode - The mode of the filter discard, either 'intersection' or 'union'.
 * @param {Object[]} filterValuesArray - An array of filter values, each with a `categoryName` and `internalName` or `name` property.
 *
 * @author: Ancy Mathai
 */
let setSKUHeaderArrangementAfterFilterDiscard = function (mode, filterValuesArray) {
    if (appCtxSvc.getCtx("SkuColumMovingEnabled") ) {
        let savedColumnConfig = vmCAService.getDataStuctureForColumnArrangementInfo('SavedSKUHeaderArragement');
        let beforeFilteringColumnConfig = vmCAService.getDataStuctureForColumnArrangementInfo('SKUHeaderArrangementBeforeFilter');
        let filterData = [];
        if(beforeFilteringColumnConfig?.length !== 0) {
            filterData = vmCAService.getHeaderDataArrangement([], '', beforeFilteringColumnConfig);
        } else if(savedColumnConfig?.length !== 0) {
            filterData =  vmCAService.getHeaderDataArrangement([], '', savedColumnConfig);
        } else {
            filterData = vmCAService.getDataSource().getSKUHeaderVMOs();
        }
        if(mode === 'intersection') {
            vmCAService.setDataStuctureForColumnArrangementInfo('SKUHeaderArrangementAfterFilterDiscard', filterSkuHeadersForIntersection(filterValuesArray, filterData));
        } else if(mode === 'union') {
            vmCAService.setDataStuctureForColumnArrangementInfo('SKUHeaderArrangementAfterFilterDiscard', filterSkuHeadersForUnion(filterValuesArray, filterData));
        }
    }
};

export let selectFilter = function (category, selectedFilters, data) {
    var filterType = localStorage.get( 'filterType' );
    if(!selectedFilters.activeFilters)
    return
    let skuHeaderVMOs = getSkuHeaders();

    const filterValuesArray = [];
    selectedFilters.categories.forEach(category => {
        category.filterValues.forEach(filterValue => {
            if (filterValue.selected && filterValue.selected.value === true) {
                filterValuesArray.push(filterValue);
            }
        });
    });
    let columnObjsToDisplay = [];

    if(filterType === 'false' || filterType === false) {
        if (filterValuesArray.length > 0) {       
            columnObjsToDisplay = filterSkuHeadersForUnion(filterValuesArray, skuHeaderVMOs);
            setSKUHeaderArrangementAfterFilterDiscard('union', filterValuesArray);
            
        }
    } else if (filterType === 'true' || filterType === true) {
        if (filterValuesArray.length > 0) {
            columnObjsToDisplay = filterSkuHeadersForIntersection(filterValuesArray, skuHeaderVMOs);
            setSKUHeaderArrangementAfterFilterDiscard('intersection', filterValuesArray);
        } 
    }

    let activeFiltersInCtx = appCtxSvc.getCtx('searchResponseInfo.activeFilters');

    appCtxSvc.updatePartialCtx("searchResponseInfo.searchFilterCategories", selectedFilters.categories);

    if (filterValuesArray.length > 0) appCtxSvc.updatePartialCtx("searchResponseInfo.activeFilters", filterValuesArray);
    else appCtxSvc.unRegisterCtx("searchResponseInfo.activeFilters");
    
    if (!activeFiltersInCtx || activeFiltersInCtx.length !== filterValuesArray.length) {
        eventBus.publish('cdm.filterSkuData', { filterSkuData: columnObjsToDisplay });
        const filterTypeCondition = (filterType === 'true' || filterType === true) && filterValuesArray.length > 0;
        if (filterTypeCondition) selectedFilters.categories = filterCategories(filterValuesArray, data);
    }
    
    if ((filterType === 'true' && filterValuesArray.length === 0) || filterType === true) {
        const activeFilters = appCtxSvc.getCtx("searchResponseInfo.activeFilters");
        if (activeFilters === undefined) {
            eventBus.publish('resetFilter');
            appCtxSvc.unRegisterCtx("searchResponseInfo.searchFilterCategories");
            const unFilteredSearchCategories = getUnFilteredSearchCategories();
            selectedFilters.categories = unFilteredSearchCategories;
            data.atomicDataRef.filterState.setAtomicData({ categories: unFilteredSearchCategories });
        }
    }
}

exports = {
    addfiltersToCtx,
    selectFilter,
    selectTypeOfFilter
};

export default exports;