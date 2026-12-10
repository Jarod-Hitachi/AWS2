// Copyright (c) 2024 Siemens

/**
 * File for handling of families.
 *
 * @module js/Pca0FamilyProviderService
 */

// COMPONENT IMPORTS
import AwCommandPanelSection from 'viewmodel/AwCommandPanelSectionViewModel';
import AwI18n from 'viewmodel/AwI18nViewModel';
import Pca0FscValue from 'viewmodel/Pca0FscValueViewModel';

//LIB IMPORTS
import eventBus from 'js/eventBus';
import _ from 'lodash';

//THIS VARIABLE IS ADDED TO SAVE FROM RE_RENDERING WILL REMOVE IN NEXT PI CHANGE
let scrollToVariability = false;
/**
 * Filters the given array of families based on the provided filter string.
 * 
 * @param {string} filterString - The filter string to apply.
 * @param {Array} families - The array of families to filter.
 * @returns {Array} - The filtered array of families.
 */
const _getFilteredFamilies = ( filterString, families ) => {
    const filteredFamilies = [];
    const wildRegexPattern =  filterString.replace( /[%*]/ig, '.*' );
    for( let familyIndex = 0; familyIndex < families.length; familyIndex++ ) {
        const family = families[ familyIndex ];
        const familyRegex = new RegExp( wildRegexPattern, 'ig' );
        if( familyRegex.test( family.familyDisplayName ) ) {
            // If family is filtered then all values are filtered
            filteredFamilies.push( family );
        } else if( family.values && family.values.length > 0 ) {
            // If family is not filtered then check if any value is filtered
            const filteredValues = [];
            for( let valueIndex = 0; valueIndex < family.values.length; valueIndex++ ) {
                const value = family.values[ valueIndex ];
                const valueRegex = new RegExp( wildRegexPattern, 'ig' );
                if( valueRegex.test( value.optValue.cellHeader1 ) || valueRegex.test( value.optValue.cellHeader2 ) ) {
                    filteredValues.push( value );
                }
            }
            if( filteredValues.length > 0 ) {
                filteredFamilies.push( {
                    ...family,
                    values: filteredValues
                } );
            }
        }
    }
    return filteredFamilies;
};

/**
 * Converts family data into a list format, optionally filtering the families based on a filter string.
 *
 * @param {Array} families - The array of family objects to be converted.
 * @param {string} filterString - The string used to filter the families. If not provided, no filtering is applied.
 * @param {string} collapsedFamilyData - The family name that is manually collapsed. ( when the user to collapse the family )
 * @param {Array} prevVariabilityList - The previous list of families and values.
 * @returns {Array} - A list of family objects and their values, excluding the 'values' property from the family objects.
 */
const _convertFamilyDataToList = ( families, filterString, collapsedFamilyData, prevVariabilityList ) => {
    const variabilityList = [];
    if ( filterString ) {
        families = _getFilteredFamilies( filterString, families );
    }
    families.forEach( ( family ) => {
        let allowValues = false;
        if ( collapsedFamilyData && collapsedFamilyData.caption === family.familyDisplayName ) {
            allowValues = !collapsedFamilyData.isCollapsed;
            family.isCollapsed = collapsedFamilyData.isCollapsed;
        } else if( prevVariabilityList ) {
            const prevFamily = prevVariabilityList.find( node => node.familyDisplayName === family.familyDisplayName );
            if ( prevFamily ) {
                allowValues = !prevFamily.isCollapsed;
            }
        } else {
            allowValues = !family.isCollapsed;
        }
        const newLength = variabilityList.push( { ...family } );
        delete variabilityList[ newLength - 1 ].values;
        if( family.values && family.values.length > 0 && allowValues ) {
            family.values.forEach( ( value ) => {
                variabilityList.push( value );
            } );
        }
    } );
    return variabilityList;
};

/**
 * Generates a family component section with specific properties and context.
 *
 * @param {Object} familyNode - The family node object containing properties for the component.
 * @param {string} familyNode.familyDisplayName - The display name of the family.
 * @param {boolean} familyNode.isHighlighted - Indicates if the family is highlighted for completeness check.
 * @param {boolean} familyNode.isCollapsed - Indicates if the family section is collapsed.
 * @param {Object} familyNode.familyCmdContext - The command context for the family.
 * @param {boolean} familyNode.singleSelect - Indicates if single selection is enabled.
 * @param {string} familyNode.singleSelectMsg - The message to display for single selection.
 * @param {string} familyNode.allowedRange - The allowed range message to display.
 * @returns {JSX.Element} The family component section.
 */
const _getFamilyComponent = ( familyNode ) => {
    let classes = 'aw-cfg-familySection ' + ( familyNode.isHighlighted ? 'aw-cfg-familyHighlightedForCompletenessCheck' : '' );
    classes += familyNode.isCollapsed ? ' aw-cfg-lastValue' : '';
    return (
        <AwCommandPanelSection alignment='HORIZONTAL' className={classes}
            caption={familyNode.familyDisplayName} collapsed={familyNode.isCollapsed} anchorPosition='RIGHT' anchor='aw_cfgFamilyCommandBar'
            context={familyNode.familyCmdContext}
            title={familyNode.familyDisplayName}>
            {familyNode.singleSelect && !familyNode.familyCmdContext.guidedMode && <AwI18n>{familyNode.singleSelectMsg}</AwI18n>}
            {familyNode.allowedRange && <AwI18n>{familyNode.allowedRange}</AwI18n>}
        </AwCommandPanelSection>
    );
};

/**
 * Generates a Pca0FscValue component with appropriate classes based on the value's position in the familyNode.
 *
 * @param {Object} valueNode - The node representing the value.
 * @param {Object} familyNode - The node representing the family, which contains the values.
 * @returns {JSX.Element} A Pca0FscValue component with the appropriate classes and properties.
 */
const _getValueComponent = ( valueNode, familyNode ) => {
    const isLastValue = familyNode.values && familyNode.values.length - 1 === valueNode.featureIndex;
    const appliedClass = isLastValue ? 'aw-cfg-lastValue afx-content-background aw-panelSection' : 'afx-content-background aw-panelSection';
    return (
        <Pca0FscValue value={{ ...valueNode }} className={appliedClass}
            family={familyNode} variantcontext='fscContext' valueaction='selectFeature'></Pca0FscValue>
    );
};

/**
 * Populates the family data and cursor object based on the given parameters.
 * 
 * @param {Array} variabilityList - The array of families.
 * @param {number} pageSize - The size of each page.
 * @param {object} oldCursor - The old cursor object.
 * @param {string} pageTo - The direction of the next page ('next' or 'previous').
 * @param {number} [startIndex=0] - The start index for loading families.
 * @param {Array} [loadedVariability] - The loaded families.
 * @param {boolean} [isFamilySelection] - Flag indicating if the selection is a family.
 * @returns {object} - An object containing the loaded families and the updated cursor object.
 */
const _populateFamilyDataAndCursorObject = ( variabilityList, pageSize, oldCursor, pageTo, startIndex = 0, loadedVariability, isFamilySelection ) => {
    let cursorObject = {};
    let variabilityToLoad = loadedVariability ? loadedVariability : [];
    if( !oldCursor && startIndex === 0 ) {
        //This is first time load of group families
        cursorObject = {
            startIndex: startIndex,
            startReached: true,
            endIndex: variabilityList.length < startIndex + pageSize ? variabilityList.length : startIndex + pageSize,
            endReached: variabilityList.length <= startIndex + pageSize
        };
    } else if( pageTo === 'next' ) {
        cursorObject = {
            startIndex: oldCursor.endIndex >= variabilityList.length ? variabilityList.length - pageSize : oldCursor.endIndex,
            endIndex: variabilityList.length < oldCursor.endIndex + pageSize ? variabilityList.length : oldCursor.endIndex + pageSize
        };
        // If only one family is remain then we need to keep the previous value to keep scroll visible :)
        if( cursorObject.startIndex === cursorObject.endIndex ) {
            cursorObject.startIndex -= pageSize;
        }
    } else if( pageTo === 'previous' ) {
        cursorObject = {
            startIndex: oldCursor.startIndex < 0 ? 0 : oldCursor.startIndex - pageSize,
            endIndex: oldCursor.startIndex
        };
        cursorObject.endIndex += 1; // To keep previous value
    } else {
        if ( startIndex !== 0 ) {
            // We are here means we want to load the variability as per given index.
            cursorObject = {
                startIndex: startIndex - 65,
                endIndex: startIndex + 15,
                isFamilySelection: isFamilySelection
            };
        } else {
            // This is the case when we are loading the families based on changed variability.
            // E.g. selection changed in feature within the cursor range.
            cursorObject = {
                startIndex: oldCursor.startIndex,
                endIndex: oldCursor.endIndex,
                isFamilySelection: isFamilySelection
            };
        }
        if ( cursorObject.endIndex === cursorObject.startIndex ) {
            cursorObject.startIndex = cursorObject.endIndex - pageSize;
        }
    }
    if( cursorObject.startIndex < 0 ) {
        cursorObject.startIndex = 0;
        cursorObject.endIndex = variabilityList.length < pageSize ? variabilityList.length : pageSize;
    }
    if( cursorObject.endIndex > variabilityList.length ) {
        cursorObject.endIndex = variabilityList.length;
        cursorObject.startIndex = variabilityList.length - pageSize < 0 ? 0 : variabilityList.length - pageSize;
    }
    if ( variabilityList.length < pageSize ) {
        cursorObject.startIndex = 0;
        cursorObject.endIndex = variabilityList.length;
    }

    if ( pageTo === 'next' ) {
        if ( cursorObject.endIndex - oldCursor.startIndex > pageSize * 2 ) {
            oldCursor.startIndex += pageSize;
        }
        variabilityToLoad = variabilityList.slice( oldCursor.startIndex, cursorObject.endIndex );
        cursorObject.startIndex = oldCursor.startIndex;
        cursorObject.startReached = oldCursor.startIndex === 0;
        cursorObject.endReached = cursorObject.endIndex >= variabilityList.length;
        cursorObject.pageTo = 'next';
    } else if ( pageTo === 'previous' ) {
        if ( oldCursor.endIndex - cursorObject.startIndex > pageSize * 2 ) {
            oldCursor.endIndex -= pageSize;
        }
        variabilityToLoad = variabilityList.slice( cursorObject.startIndex, oldCursor.endIndex );
        cursorObject.endIndex = oldCursor.endIndex;
        cursorObject.startReached = cursorObject.startIndex === 0;
        cursorObject.endReached = oldCursor.endIndex >= variabilityList.length;
        cursorObject.pageTo = 'previous';
    } else {
        variabilityToLoad = [];
        variabilityToLoad = variabilityList.slice( cursorObject.startIndex, cursorObject.endIndex );
        cursorObject.startReached = cursorObject.startIndex === 0;
        cursorObject.endReached = cursorObject.endIndex >= variabilityList.length;
        cursorObject.pageTo = '';
    }
    return { variabilityToLoad, cursorObject };
};


let exports = {};
/**
 * Gets the family data based on the provided parameters.
 * @param {Object} cursor - The data provider for the families.
 * @param {Number} pageSize - Page size to show the families.
 * @param {Array} families - The complete array of families coming from server( FOR NEXT AND PREVIOUS ITS AS CALCULATED).
 * @param {String} pageTo - The direction of the next page ('next' or 'previous').
 * @param {String} currentGroup - Name of the current group.
 * @param {String} previousGroup - Name of the previous group.
 * @param {String} newFamilyUid - The new family uid.
 * @param {String} oldFamilyUid - The old family uid.
 * @param {Array} loadedVariability - The loaded families.
 * @param {String} filterString - The filter string to apply.
 * @returns {Object} - An object containing the loaded families and the updated cursor object.
 */
export const getFamilyData = ( cursor, pageSize, families, pageTo, currentGroup, previousGroup, newFamilyUid, oldFamilyUid, loadedVariability, filterString ) => {
    let variabilityList = pageTo && pageTo !== '' ? families : _convertFamilyDataToList( families, filterString ); // next and previous we already have the data
    let result = {};
    if( pageTo === 'next' || pageTo === 'previous' ) {
        result = _populateFamilyDataAndCursorObject( variabilityList, pageSize, cursor, pageTo, null, loadedVariability );
    } else {
        let startIndex = 0;
        let isFamilySelection = false;
        if ( newFamilyUid !== oldFamilyUid ) {
            startIndex = variabilityList.findIndex( node => node.alternateID === newFamilyUid || node.optValueStr === newFamilyUid );
            if ( startIndex === -1 ) {
                startIndex = 0;
            } else {
                isFamilySelection = !variabilityList[ startIndex ].isFeature;
            }
        }
        if( currentGroup !== previousGroup ) {
            cursor = null;
        }
        result = _populateFamilyDataAndCursorObject( variabilityList, pageSize, cursor, null, startIndex, null, isFamilySelection );
        if ( loadedVariability && ( loadedVariability[0].isCollapsed || loadedVariability[0].isCollapsed !== result.variabilityToLoad[0].isCollapsed ) ) {
            scrollToVariability = true;
        } else {
            scrollToVariability = false;
        }
    }
    if ( !result.loadedCount ) {
        result.loadedCount = result.variabilityToLoad.length + '/' + variabilityList.length;
    }
    result.moveToFamilyUid = newFamilyUid;
    result.groupName = currentGroup;
    result.variabilityList = variabilityList;
    return result;
};

/**
 * Retrieves filtered family data based on the provided parameters.
 * This function only gets called when group is changed.
 * @param {string} filterString - The filter string to apply.
 * @param {any} cursorObject - The family provider object.
 * @param {number} pageSize - The page size for pagination.
 * @param {Array} families - The array of families.
 * @param {string} currentGroup - The current group.
 * @param {string} previousGroup - The previous group.
 * @param {string} newFamilyUid - The new family uid.
 * @param {string} oldFamilyUid - The old family uid.
 * @returns {Object} - The filtered family data object.
 */
export const loadInitialFamilies = ( filterString, cursorObject, pageSize, families, currentGroup, previousGroup, newFamilyUid, oldFamilyUid ) => {
    const result = exports.getFamilyData( cursorObject, pageSize, families, '', currentGroup, previousGroup, newFamilyUid, oldFamilyUid, null, filterString );
    result.loadedCount = result.variabilityToLoad.length + '/' + result.variabilityList.length;
    result.groupName = currentGroup;
    return { ...result, pageSize };
};

/**
 * Updates the scroll position based on the provided parameters.
 * @param {Object} refElemts - The reference elements.
 * @param {String} objectToScroll - uid of the object to scroll it can be feature or family. 
 * @param {Object} cursor - The current loaded variability information. 
 * @param {String} oldFamilyUid - The old family uid.
 * @returns {String} - Object uid to keep track with previous change.
 */
export const setScrollPosition = ( refElemts, objectToScroll, cursor ) => {
    if( refElemts && objectToScroll ) {
        const parentElement = refElemts.get( 'Pca0Variability' );
        let found = false;
        const el = parentElement.current;

        if ( cursor.pageTo === '' && scrollToVariability ) {
            [ ...el.childNodes ].forEach( ( child ) => {
                if( !found && child.id === objectToScroll ) {
                    // center the element is required to save from previous scroll event
                    child.scrollIntoView( { behavior: 'auto', block: 'center' } );
                    found = true;
                    scrollToVariability = false;
                }
            } );
        }
    }
    return objectToScroll;
};


/**
 * Loads filter families based on the provided parameters.
 *
 * @param {string} filterString - The string used to filter the families.
 * @param {Object} cursorObject - The cursor object for pagination.
 * @param {number} pageSize - The number of items per page.
 * @param {Array} families - The array of families to be loaded.
 * @param {Object} currentGroup - The current group context.
 * @param {Object} previousGroup - The previous group context.
 * @returns {Promise} A promise that resolves when the families are loaded.
 */
export const loadFilterFamilies = ( filterString, cursorObject, pageSize, families, currentGroup, previousGroup ) => {
    return loadInitialFamilies( filterString, cursorObject, pageSize, families, currentGroup, previousGroup );
};


/**
 * Sets up IntersectionObservers to handle infinite scrolling for a list of elements.
 * Observers are created to detect when the user has scrolled to the top or bottom of the list,
 * triggering events to load the previous or next set of items.
 * @param {Map} elementRefList - Map containing references to list elements.
 * @param {boolean} isLoading - Flag indicating if data is currently being loaded.
 * @param {Object} cursor - Object containing pagination information.
 * @param {IntersectionObserver} prevObserver - IntersectionObserver for detecting previous page load.
 * @param {IntersectionObserver} nextObserver - IntersectionObserver for detecting next page load.
 * @returns {Object} Updated observers and element reference list.
 */
export const setIntersectionObserver = ( elementRefList, isLoading, cursor, prevObserver, nextObserver ) => {
    // check for next page
    const parentRef = elementRefList ? elementRefList.get( 'Pca0Variability' ) : null;
    const firstListItem = elementRefList.get( 'Pca0VariabilityPreviousLoader' ); // for previoius page handling
    const lastListItem = elementRefList.get( 'Pca0VariabilityLoader' ); // for next page handling
    if( elementRefList && !isLoading ) {
        if ( !nextObserver && parentRef.current ) {
            const options = {
                // Use the root element ref
                rootMargin: '0px',
                threshold: 0.8
            };
            nextObserver = new IntersectionObserver( ( entries ) => {
                if ( entries[0].isIntersecting ) {
                    eventBus.publish( 'pca0FeaturesScroll.loadNextVariability' );
                }
            }, options );
        }

        if ( lastListItem.current && !cursor.endReached ) {
            nextObserver.observe( lastListItem.current );
        }
    }

    // check for previous page
    if( elementRefList && !isLoading ) {
        if ( !prevObserver && parentRef.current ) {
            const options = {
                // Use the root element ref
                rootMargin: '20px',
                threshold: 1
            };
            prevObserver = new IntersectionObserver( ( entries ) => {
                if ( entries[0].isIntersecting ) {
                    eventBus.publish( 'pca0FeaturesScroll.loadPreviousVariability' );
                }
            }, options );
        }

        if ( firstListItem.current && !cursor.startReached ) {
            prevObserver.observe( firstListItem.current );
        }
    }
    if ( isLoading && nextObserver && prevObserver && elementRefList ) {
        // We are here means we are loading the data so we need to remove the observer from the last element of li
        if ( firstListItem.current ) {
            prevObserver.unobserve( firstListItem.current );
        }

        // Last element of li
        if ( lastListItem.current ) {
            nextObserver.unobserve( lastListItem.current );
        }
    }
    return { nextObserver, prevObserver, elementRefList };
};

/**
 * Renders the variability list based on the provided properties.
 *
 * @param {Object} props - The properties object.
 * @param {Object} props.viewModel - The view model containing data for rendering.
 * @param {Object} props.viewModel.data - The data object within the view model.
 * @param {Array} props.viewModel.data.variabilityToLoad - The list of variability items to load.
 * @param {boolean} props.viewModel.data.isLoading - Flag indicating if data is currently loading.
 * @param {Object} props.viewModel.data.cursor - The cursor object for pagination.
 * @param {boolean} props.viewModel.data.cursor.startReached - Flag indicating if the start of the list is reached.
 * @param {boolean} props.viewModel.data.cursor.endReached - Flag indicating if the end of the list is reached.
 * @param {Array} props.families - The list of family objects.
 * @param {Map} props.elementRefList - A map of element references.
 * @returns {JSX.Element} The rendered variability list component.
 */
export const pca0VariabilityRenderFunction = ( props ) => {
    const { viewModel, families, elementRefList } = props;
    const { variabilityToLoad, isLoading, cursor } = viewModel.data;
    if( _.isUndefined( variabilityToLoad )  ) {
        return <></>;
    }
    const lastItemRef = elementRefList.get( 'Pca0VariabilityLoader' );
    const fistItemRef = elementRefList.get( 'Pca0VariabilityPreviousLoader' );
    return (
        <div>
            <ul ref={elementRefList.get( 'Pca0Variability' )}>
                { variabilityToLoad.map( ( item, index ) => {
                    let keyValue = item.alternateID;
                    let prevItemRef = index === 15 && !cursor.startReached ? fistItemRef : null;
                    return (
                        <li key={ keyValue }
                            id={ keyValue }
                            ref={prevItemRef}>
                            {!item.isFeature && _getFamilyComponent( item )}
                            {item.isFeature && families[item.familyIndex] && _getValueComponent( item, families[item.familyIndex] )}
                        </li>
                    );
                }
                )}

                { !cursor.endReached && <li ref={lastItemRef} style={{ height: '20px' }} />}
            </ul>
            {isLoading && <p>Loading...</p>}
        </div>
    );
};

/**
 * Update structure as per collapse or expand of family
 * @param {Object} eventData contains { isCollapsed - true or false, caption - familyName }
 * @param {List} variabilityList - list of all families and values like [ family, value, value2, family2, value3, value4 ]
 * @param {Object} cursor - cursor object
 * @param {List} variabilityToLoad - subset of variabilityList familes and values to load like [ family2, value3, value4 ]
 * @param {Object} families - list of families containts values
 * @param {Number} pageSize - page size
 * @returns {List} returns new list of families and values to load like if family is collapsed then remove all values of that family
 * and if family is expanded then add all values of that family
 * e.g. [ family, value, value2, family2, value3, value4 ] => [ family, family2, value3, value4 ]
 */
export const updateVariabilityWhenCollapseOrExpand = ( eventData, variabilityList, cursor, variabilityToLoad, families, pageSize ) => {
    let newVariabilityList = _convertFamilyDataToList( families, '', eventData, variabilityList );
    let result =  _populateFamilyDataAndCursorObject( newVariabilityList, pageSize, cursor );
    result.cursorObject.changeDueToExpandCollapse = true;
    return { newVariabilityToLoad: result.variabilityToLoad, newVariabilityList, newCursor: result.cursorObject };
};

/**
 * Removes the provided IntersectionObservers by disconnecting them.
 *
 * @param {IntersectionObserver} prevObserver - The previous IntersectionObserver to be disconnected.
 * @param {IntersectionObserver} nextObserver - The next IntersectionObserver to be disconnected.
 */
export const removeIntersectionObserver = ( prevObserver, nextObserver ) => {
    prevObserver.disconnect();
    nextObserver.disconnect();
};

export default exports = {
    getFamilyData,
    loadInitialFamilies,
    setScrollPosition,
    loadFilterFamilies,
    pca0VariabilityRenderFunction,
    updateVariabilityWhenCollapseOrExpand,
    setIntersectionObserver,
    removeIntersectionObserver
};
