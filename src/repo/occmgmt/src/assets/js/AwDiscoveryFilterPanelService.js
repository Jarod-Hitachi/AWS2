// Copyright 2021 Siemens Product Lifecycle Management Software Inc


import AwPanelBody from 'viewmodel/AwPanelBodyViewModel';
import AwDiscoveryRecipeChips from 'viewmodel/AwDiscoveryRecipeChipsViewModel';
import AwFilterPanel from 'viewmodel/AwFilterPanelViewModel';


import AwPanelFooter from 'viewmodel/AwPanelFooterViewModel';
import AwButton from 'viewmodel/AwButtonViewModel';
import AwI18n from 'viewmodel/AwI18nViewModel';
import AwSeparator from 'viewmodel/AwSeparatorViewModel';
import AwLabel from 'viewmodel/AwLabelViewModel';
import AwEmptyWorkarea from 'viewmodel/AwEmptyWorkareaViewModel';
import { EnableWhen, ExistWhen } from 'js/hocCollection';

const AwButtonEnableWhenExistWhen = EnableWhen( ExistWhen( AwButton ) );


/**
 * render function for Awb0DiscoveryFilterCommandSubPanel
 * @param {*} props context for render function interpolation
 * @returns {JSX.Element} react component
 */
export const awDiscoveryFilterPanelRenderFunction = ( props ) => {
    let subPanelContext = props.subPanelContext;
    let { viewModel: { dispatch }, actions, fields, i18n } = props;

    if( subPanelContext && subPanelContext.fields ) {
        fields = { ...fields, ...subPanelContext.fields };
    }

    let hasRecipe = fields.recipeState && fields.recipeState.recipe && fields.recipeState.recipe.length > 0;
    let displayNoFacetsMessage = false;
    if ( fields.searchState && !fields.searchState.searchInProgress && fields.searchState.noFilterCategories ) {
        displayNoFacetsMessage = true;
    }

    let isReadOnly = false;
    if( props.subPanelContext.occContext && props.subPanelContext.occContext.readOnlyFeatures
        && props.subPanelContext.occContext.readOnlyFeatures.Awb0StructureFilterFeature ) {
        isReadOnly = true;
    }

    const selectFilterAction = ( filter, category ) => {
        dispatch( { path: 'data.appliedFilter', value: { appliedFilterValue: filter, appliedFilterCategory: category } } );
        actions.updateSearchStateAfterFilterAction();
    };

    const facetSearchAction = ( categoryForFacetSearchInput, category ) => {
        dispatch( { path: 'data.facetCategoryInput', value: { categorySearchInput: categoryForFacetSearchInput, facetCategory: category }  } );
        if( category.categoryType === 'Partition' && ( categoryForFacetSearchInput.facetSearchString === undefined || !category.expand ) ) {
            actions.updatePartitionSchemeFacet();
        } else{
            actions.performFacetSearch();
        }
    };

    const excludeCategoryAction = ( category, excludeCategoryToggleValue ) => {
        dispatch( { path: 'data.toggleCategoryInput', value: { excludeCategoryToggleValue: excludeCategoryToggleValue, excludeCategory: category } } );
        actions.toggleCategoryLogic();
    };

    return (
        < >
            <AwPanelBody scrollable='false'>


                { hasRecipe &&
                <AwDiscoveryRecipeChips enableChips={!isReadOnly }
                    recipeObject={fields.recipeState}>
                </AwDiscoveryRecipeChips>
                }

                { hasRecipe &&
                <AwSeparator></AwSeparator>

                }

                { isReadOnly &&
                    <div className='sw-row aw-filter-italicText'>
                        <div className='sw-column'>
                            <AwLabel {...fields.showFiltersDisabledMessage}></AwLabel>
                        </div>
                    </div>
                }

                { displayNoFacetsMessage &&
                    <AwEmptyWorkarea className='aw-base-scrollPanel'
                        image='graEmptySearch'
                        title={i18n.noResultsFound}
                        hint={i18n.noFacetsFoundMessage}>
                    </AwEmptyWorkarea>
                }

                { !( displayNoFacetsMessage || isReadOnly ) &&
                    <AwFilterPanel subPanelContext={{ searchState:fields.searchState }} selectFilterCallBack={selectFilterAction} stringFacetCallBack={facetSearchAction}
                        excludeCategoryCallBack={excludeCategoryAction}>
                    </AwFilterPanel>
                }
            </AwPanelBody>
            { !subPanelContext.sharedData.autoApply && !subPanelContext.sharedData.hideFilterApply && !isReadOnly &&
            <AwPanelFooter>
                <br>
                </br>
                <AwButtonEnableWhenExistWhen size='auto' action={actions.applyFilter} enableWhen={subPanelContext.sharedData.enableFilterApply} existWhen={!subPanelContext.sharedData.IsEmbeddedComponent}>
                    <AwI18n>
                        {i18n.filterButtonTitle}
                    </AwI18n>
                </AwButtonEnableWhenExistWhen>
                <AwButtonEnableWhenExistWhen size='auto' action={actions.applyFilterForHostedPanel} enableWhen={subPanelContext.sharedData.enableFilterApply} existWhen={subPanelContext.sharedData.IsEmbeddedComponent}>
                    <AwI18n>
                        {i18n.filterButtonTitle}
                    </AwI18n>
                </AwButtonEnableWhenExistWhen>
            </AwPanelFooter>
            }
        </>
    );
};
