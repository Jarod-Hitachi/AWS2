/**
 * @fileOverview The "dcd" plugin.
 * This plugin is used to add DCD Text to work instructions editor.
 */
'use strict';

(function() {
    CKEDITOR.plugins.add('dcd', {
        requires: 'widget',

        onLoad: function() {
            // Register styles for dcd widget frame.
            CKEDITOR.addCss('dcd{background-color:#fff;color:#009898}');
            CKEDITOR.addCss('dcd{display:inline}');
            CKEDITOR.addCss('.cke_widget_wrapper:hover>.cke_widget_element{outline:none}');
            CKEDITOR.addCss('.cke_widget_wrapper.cke_widget_focused>.cke_widget_element, .cke_widget_wrapper .cke_widget_editable.cke_widget_editable_focused{outline:none} .cke_widget_wrapper{display:inline}');

        },

        init: function(editor) {

            editor.widgets.add('dcd', {
                template: '<dcd></dcd>',
                upcast: function(el) {
                    var isDCD = el.name === 'dcd';
                    return isDCD;
                }
            });
        }
    });

})();
