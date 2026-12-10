
// Copyright (c) 2024 Siemens

/**
 * @module js/mbmRecipePanelService
 */
import { getField } from 'js/utils';
import AwCommandPanel from 'viewmodel/AwCommandPanelViewModel';
import AwPanelHeader from 'viewmodel/AwPanelHeaderViewModel';
import AwPanelBody from 'viewmodel/AwPanelBodyViewModel';
import AwI18n from 'viewmodel/AwI18nViewModel';
import AwBreak from 'viewmodel/AwBreakViewModel';
import AwTextbox from 'viewmodel/AwTextboxViewModel';
import AwCommandPanelSection from 'viewmodel/AwCommandPanelSectionViewModel';
import AwPanelFooter from 'viewmodel/AwPanelFooterViewModel';
import AwButton from 'viewmodel/AwButtonViewModel';
import AwFilterPanel from 'viewmodel/AwFilterPanelViewModel';
import AwLabel from 'viewmodel/AwLabelViewModel';
import { EnableWhen, ExistWhen } from 'js/hocCollection';
const AwButtonEnableWhenExistWhen = ExistWhen( EnableWhen( AwButton ) );
const AwCommandPanelSectionExistWhen = ExistWhen( AwCommandPanelSection );
import discoveryFilterService from 'js/discoveryFilterService';
import _ from 'lodash';
import recipeHandler from 'js/recipeHandler';


export const recipePanelRenderFunction = ( props ) => {
    let subPanelContext = props.subPanelContext;
    let { viewModel: { data, dataProviders, dispatch }, actions, fields, i18n  } = props;
    data = { ...data, dataProviders, dispatch };
    if( subPanelContext && subPanelContext.fields ) {
        fields = { ...fields, ...subPanelContext.fields };
    }

    const isRecipeCreateMode = subPanelContext && subPanelContext.isRecipeCreate;
    const isRecipeEditMode = subPanelContext && subPanelContext.isRecipeEdit;
    if ( isRecipeEditMode ) {
        subPanelContext.isPinUnpinEnabled = false;
    }
    const isRecipeCriteriaModified = isRecipeCriteriaChanged( data, fields, isRecipeEditMode, subPanelContext.recipeContext );
    const isReadOnly = isReadOnlyFeature( data );
    const isProgress = data && data.isProgress;

    const selectFilterCallback = ( filter, category ) => {
        dispatch( { path: 'data.appliedFilter', value: { appliedFilterValue: filter, appliedFilterCategory: category } } );
        actions.updateSearchStateAfterFilterAction();
    };

    const facetSearchCallback = ( categoryForFacetSearchInput, category ) => {
        dispatch( { path: 'data.facetCategoryInput', value: { categorySearchInput: categoryForFacetSearchInput, facetCategory: category }  } );
        if( category.categoryType === 'Partition' && ( categoryForFacetSearchInput.facetSearchString === undefined || !category.expand ) ) {
            actions.updatePartitionSchemeFacet();
        } else{
            actions.performFacetSearch();
        }
    };

    const excludeCategoryCallback = ( category, excludeCategoryToggleValue ) => {
        dispatch( { path: 'data.toggleCategoryInput', value: { excludeCategoryToggleValue: excludeCategoryToggleValue, excludeCategory: category } } );
        actions.toggleCategoryLogic();
    };
    return (
        <>
            <AwCommandPanel caption={isRecipeCreateMode ? i18n.mbmCreateBomRecipe : i18n.mbmEditBomRecipe} context={subPanelContext}>
                <AwPanelHeader>
                    {isRecipeCreateMode && <AwI18n>{i18n.mbmCreateRecipeHeaderDesc}</AwI18n>}
                    {isRecipeEditMode && <AwI18n>{i18n.mbmEditRecipeHeaderDesc}</AwI18n>}
                    <AwBreak></AwBreak>
                </AwPanelHeader>
                <AwPanelBody>
                    <AwTextbox {...getField( 'data.recipeNameTextBox', fields )}></AwTextbox>
                    <div className='aw-base-scrollPanel w12'>
                        <AwCommandPanelSectionExistWhen
                            caption={i18n.mbmUsageAddress}
                            existWhen={ !isReadOnly && data && data.usageAddress }
                            collapsed={false}
                        >
                            <AwTextbox {...getField( 'data.usageAddressTextBox', fields )}></AwTextbox>
                        </AwCommandPanelSectionExistWhen>
                        <AwCommandPanelSectionExistWhen
                            caption={i18n.mbmPositionDesignator}
                            existWhen={ !isReadOnly && data && data.positionDesignator}
                            collapsed={false}
                        >
                            <AwTextbox {...getField( 'data.positionDesignatorTextBox', fields )}></AwTextbox>
                        </AwCommandPanelSectionExistWhen>

                        { isReadOnly &&
                                <div className='sw-row aw-filter-italicText'>
                                    <div className='sw-column'>
                                        <AwLabel {...fields.filtersDisabledMessage}></AwLabel>
                                    </div>
                                </div>
                        }

                        { !isReadOnly &&
                                <AwFilterPanel
                                    subPanelContext={{ searchState:fields.searchState }}
                                    selectFilterCallBack={selectFilterCallback}
                                    stringFacetCallBack={facetSearchCallback}
                                    excludeCategoryCallBack={excludeCategoryCallback}>
                                </AwFilterPanel>
                        }
                    </div>
                </AwPanelBody>

                <AwPanelFooter>
                    <AwButtonEnableWhenExistWhen
                        action={actions.createRecipeAction}
                        size='auto'
                        existWhen={isRecipeCreateMode}
                        enableWhen={isRecipeCriteriaModified && !isProgress}>
                        <AwI18n>
                            {i18n.mbmCreate}
                        </AwI18n>
                    </AwButtonEnableWhenExistWhen>
                    <AwButtonEnableWhenExistWhen
                        action={actions.createRecipeAndResolveAction}
                        size='auto'
                        existWhen={false}
                        enableWhen={isRecipeCriteriaModified && !isProgress}>
                        <AwI18n>
                            {i18n.mbmCreateAndResolveRecipe}
                        </AwI18n>
                    </AwButtonEnableWhenExistWhen>
                    <AwButtonEnableWhenExistWhen
                        action={actions.saveRecipeAction}
                        size='auto'
                        existWhen={isRecipeEditMode}
                        enableWhen={isRecipeCriteriaModified && !isProgress}>
                        <AwI18n>
                            {i18n.save}
                        </AwI18n>
                    </AwButtonEnableWhenExistWhen>
                    <AwButtonEnableWhenExistWhen
                        action={actions.saveRecipeAndResolveAction}
                        size='auto'
                        existWhen={false}
                        enableWhen={isRecipeCriteriaModified && !isProgress}>
                        <AwI18n>
                            {i18n.mbmSaveAndResolveRecipe}
                        </AwI18n>
                    </AwButtonEnableWhenExistWhen>
                </AwPanelFooter>
            </AwCommandPanel>
        </>
    );
};

/**
 *
 * @param {Object} data data
 * @returns {boolean} true if readonly otherwise false
 */
function isReadOnlyFeature( data ) {
    return data && data.occContextForRecipe && data.occContextForRecipe.readOnlyFeatures && data.occContextForRecipe.readOnlyFeatures.Awb0StructureFilterFeature;
}

/**
 *
 * @param {Object} data data
 * @returns {String} pci uid
 */
function getPciUid( data ) {
    return  data && data.occContextForRecipe && data.occContextForRecipe.productContextInfo ? data.occContextForRecipe.productContextInfo.uid : null;
}
/**
 *
 * @param {Object} data data
 * @param {Object} fields fields
 * @param {String} isEditeMode isEditeMode
 * @param {String} recipeContextKey recipeContextKey
 * @returns{boolean} true if modified/changed otherwise false
 */
function isRecipeCriteriaChanged( data, fields, isEditeMode,  recipeContextKey  ) {
    let isNameModified =  isRecipeNameModified( data, isEditeMode );
    let usgAddressState = checkUsagesAddressModified( data, isEditeMode );
    let posDesignatorState = checkPositionDesignatorModified( data, isEditeMode );
    let srchStateState = checkSearchStateModified( fields, recipeContextKey, getPciUid( data ) );

    let isModified = usgAddressState.changed || posDesignatorState.changed  || srchStateState.changed;
    if ( isEditeMode ) {
        let isClearAll = usgAddressState.clear && posDesignatorState.clear && srchStateState.clear;
        isModified = ( isModified  || isNameModified ) && !isClearAll;
    }else{
        isModified = isModified && isNameModified;
    }
    return isModified;
}
/**
 * Recipe input filed
 * @param {Object} inputField input name input field
 * @param {String} value  input  textbox field to update
 * @returns {String} updateed value
 */
function updateInputField( inputField, value ) {
    if ( inputField ) {
        inputField.update( value, inputField );
    }
    return value;
}

/**
 * clear recipe input filed
 * @param {Object} formProp form property
 */
function clearInputField( formProp  ) {
    if ( formProp ) {
        formProp.clear();
    }
}
/**
* @param {object} data data
* @param {boolean} isEditeMode true if editMode otherwise false
* @returns {boolean} ture if modified otherwise false
*/
function isRecipeNameModified( data, isEditeMode ) {
    if ( data && data.recipeNameTextBox ) {
        let value =  _.trim( data.recipeNameTextBox.dbValue );
        let dafaultValue = data.recipeName;
        if ( isEditeMode ) {
            return !_.isEmpty( value ) && !_.isEmpty( dafaultValue ) && value !== dafaultValue;
        }
        return !_.isEmpty( value );
    }
    return false;
}

/**
 *
 * @param {Object} recipe recipe
 * @param {String} path path
 * @param {String} value value
 * @param {Function} dispatch dispatch
 * @param {boolean} isEditeMode true if editMode otherwise false
 * @returns {boolean} ture if modified/edited otherwise false
 */
function isModified( recipe, path, value, dispatch, isEditeMode ) {
    let defaultValue = '';
    if ( recipe ) {
        defaultValue = recipe.defaultValue;

        if ( recipe.updatedValue !== value ) {
            recipe.updatedValue = value;
            dispatch( { path: path, value: recipe } );
        }
    }
    let isModified = defaultValue !== value;
    isModified = isEditeMode ? isModified : isModified && !_.isEmpty( value );
    return  { changed:isModified, clear:_.isEmpty( value ) };
}

/**
 *
 * @param {object} data data
 * @param {boolean} isEditeMode true if editMode otherwise false
 * @returns {boolean} ture if modified/edited otherwise false
 */
function checkUsagesAddressModified( data, isEditeMode ) {
    if ( data && data.usageAddressTextBox ) {
        let value = _.trim( data.usageAddressTextBox.dbValue );
        return isModified( data.usageAddress, 'data.usageAddress', value, data.dispatch, isEditeMode );
    }
    return { changed:false, clear:false };
}

/**
 *
 * @param {object} data data
 * @param {boolean} isEditeMode true if editMode otherwise false
 * @returns {boolean} ture if modified/edited otherwise false
 */
function checkPositionDesignatorModified( data, isEditeMode ) {
    if ( data && data.positionDesignatorTextBox ) {
        let value = _.trim( data.positionDesignatorTextBox.dbValue );
        return isModified( data.positionDesignator, 'data.positionDesignator', value, data.dispatch, isEditeMode );
    }
    return { changed:false, clear:false };
}

/**
 *
 * @param {Object} fields fields
 * @param {String} contextKey recipe context key
 * @param {String} pciUID uid
 * @returns {boolean} ture if modified/edited otherwise false
 */
function checkSearchStateModified( fields, contextKey, pciUID ) {
    let existingFilters = getValueForRecipeCriteria( fields.searchState.appliedFilterMap );
    let activeFilteres = getValueForRecipeCriteria( fields.searchState.activeFilterMap );
    let isModifiedRecipe = false;
    if ( activeFilteres ) {
        //check if any existing filter is removed
        let removedFilteres = existingFilters ? _.filter( existingFilters, ( filter, key )=>{ return Object.keys( activeFilteres ).indexOf( key ) < 0; } ) : [];

        //checked if any new filter is added
        let keys = existingFilters ? Object.keys( existingFilters ) : Object.keys( activeFilteres );
        let addedFilters =  _.filter( activeFilteres, ( filter, key )=>{ return keys.indexOf( key ) < 0; } );

        //check if any existing filter is modified
        let existingModifiedFilters = existingFilters ? _.filter( activeFilteres, ( filter, key )=>{ return Object.keys( existingFilters ).indexOf( key ) > -1 && filter !== existingFilters[key]; } ) : [];

        isModifiedRecipe = !_.isEmpty( removedFilteres ) || !_.isEmpty( addedFilters ) || !_.isEmpty( existingModifiedFilters );
    }

    let persistentRecipes =  recipeHandler.getPersistentRecipe( contextKey, pciUID );
    let currentRecipes = fields.recipeState.getValue().recipe;

    //check all criteria removed
    let isClearAll = _.isEmpty( currentRecipes );
    //check exclude criteria is changed
    let isExcludeCriteriaChangeed = isExcludeOptionChanged( persistentRecipes, currentRecipes );
    isModifiedRecipe = isModifiedRecipe || isExcludeCriteriaChangeed;

    return { changed:isModifiedRecipe, clear:isClearAll };
}
/**
 *
 * @param {Object} existingRecipes existingRecipes
 * @param {Object} currentRecipes currentRecipes
 * @returns{Boolean} true if exclude include change otherwise false
 */
function isExcludeOptionChanged( existingRecipes, currentRecipes ) {
    if ( !existingRecipes && !currentRecipes ) {
        return false;
    }
    if ( existingRecipes.length === 0 || currentRecipes.length === 0 ) {
        return false;
    }
    if ( currentRecipes.length !== existingRecipes.length ) {
        return false;
    }

    for( var i = 0; i < currentRecipes.length; i++ ) {
        if( currentRecipes[ i ].criteriaType !== existingRecipes[ i ].criteriaType ||
            currentRecipes[ i ].criteriaOperatorType !== existingRecipes[ i ].criteriaOperatorType ) {
            return true;
        }
    }

    return false;
}
/**
 *
 * @param {Object} recipeCriteria recipeCriteria
 * @returns {Object} object
 */
function getValueForRecipeCriteria( recipeCriteria ) {
    if ( recipeCriteria ) {
        let criterias = {};
        _.forEach( recipeCriteria, ( value, key )=>{
            let values = [];
            _.forEach( value, obj=>{
                values.push( obj.stringDisplayValue );
            } );
            criterias[key] = values.sort().join( '^' );
        } );
        return criterias;
    }
    return null;
}

/**
 *
 * @param {Object} categorySearchInput category search input state
 * @param {Object} recipeState recipe state
 * @returns {Object} search input map for selected category
 */
function getSelectedFilterMapInputForFacetSearch( categorySearchInput,  recipeState ) {
    let currentRecipes = recipeState.getValue().recipe;
    let filterMap = {};
    filterMap[categorySearchInput.name] = [];
    currentRecipes.forEach( recipe=>{
        if ( categorySearchInput.name === recipe.criteriaValues[0] ) {
            for ( let idx = 1; idx < recipe.criteriaValues.length; idx++ ) {
                filterMap[categorySearchInput.name].push( {
                    stringValue:recipe.criteriaValues[idx],
                    searchFilterType:'StringFilter',
                    selected:true
                } );
            }
        }
    } );
    return filterMap;
}


/**
 *
 * @param {Object} response search response
 * @param {Object} searchState searchState
 * @param {Object} searchStateUpdater searchStateUpdater
 * @param {Object} categoryForFacetSearchInput categoryForFacetSearchInput
 * @param {Object} category category
 * @param {Object} productContextInfoUid productContextInfoUid
 * @returns {Object} object
 */
function updateCategoriesAfterFacetSearch( response, searchState, searchStateUpdater, categoryForFacetSearchInput, category, productContextInfoUid ) {
    let filterMap = searchState.activeFilterMap;
    if ( _.isEmpty( filterMap ) ) {
        filterMap = searchState.appliedFilterMap;
    }
    _.forEach( filterMap, ( filters, key )=>{
        let searchFilterMap = response.searchFilterMap[key];
        _.forEach( filters, filter=>{
            _.forEach( searchFilterMap, value=>{
                if ( value.stringDisplayValue === filter.stringDisplayValue ) {
                    value.selected = true;
                }
            } );
        } );
    } );

    return discoveryFilterService.updateCategoriesAfterFacetSearch( response, searchState, searchStateUpdater, categoryForFacetSearchInput, category, productContextInfoUid );
}


/**
 * clear recipe
 * @param {Object} searchState searchState
 * @param {Object} recipeState recipeState
 * @param {Object} sharedData sharedData
 * @param {Object} searchStateUpdater searchStateUpdater
 * @param {Object} occContext occContext
 *
 */
function clearRecipe( searchState, recipeState, sharedData, searchStateUpdater, occContext ) {
    if ( recipeState.recipe.length > 0 ) {
        if ( searchState.activeFilters || searchState.activeFilterMap ) {
            searchState.activeFilters = {};
            searchState.activeFilterMap = {};
        }
        recipeState.isClearAll = true;
        discoveryFilterService.clearRecipe( searchState, recipeState, searchStateUpdater, occContext, sharedData );
    }
}

/**
 * close popup panel
 * @param {Object} popupApi popupApi
 */
function closeRecipePanel( popupApi ) {
    if ( popupApi ) {
        popupApi.hide();
    }
}
export default{
    updateInputField,
    updateCategoriesAfterFacetSearch,
    closeRecipePanel,
    clearRecipe,
    clearInputField,
    getSelectedFilterMapInputForFacetSearch
};
