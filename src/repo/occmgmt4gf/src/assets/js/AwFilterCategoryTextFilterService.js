// Copyright (c) 2022 Siemens


/*eslint-disable jsx-a11y/click-events-have-key-events*/
/*eslint-disable jsx-a11y/no-static-element-interactions*/
/*eslint-disable jsx-a11y/anchor-is-valid*/
/* eslint-disable new-cap */

/**
 * This is a service file for text category
 *
 * @module js/AwFilterCategoryTextFilterService
 */

import AwTextarea from 'viewmodel/AwTextareaViewModel';

var exports = {};

export let clearCategoryValue = ( categoryValue ) => {
    categoryValue.dbValue = '';
};


export const awFilterCategoryTextFilterRenderFunction = ( props ) => {
    let prop  = { ...props };
    let { category } = prop;
    let { fields } = prop;

    const getRow = ( category ) => {
        if( category.categoryType === 'Attribute' ) {
            // Save the Category details
            return (
                <div
                    title={category.displayName}>
                    <AwTextarea {...Object.assign( {}, fields.categoryValue, { autocomplete:'off' } )} aria-label={category.displayName}></AwTextarea>
                </div>
            );
        }
    };

    return (
        <div>
            {
                getRow( category )
            }
        </div>
    );
};

export default exports = {
    awFilterCategoryTextFilterRenderFunction,
    clearCategoryValue
};

