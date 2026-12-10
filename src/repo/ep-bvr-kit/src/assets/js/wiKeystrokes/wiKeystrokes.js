//@<COPYRIGHT>@
//==================================================
//Copyright 2024.
//Siemens Product Lifecycle Management Software Inc.
//All Rights Reserved.
//==================================================
//@<COPYRIGHT>@
/**
 * Plugin to support keystrokes for WI Editor
 */
import { ckeditor5ServiceInstance } from 'js/wiEditor.service';

export default class WIKeystrokes extends ckeditor5ServiceInstance.Plugin {
    init() {
        this.keyStrokeEvent();
    }
    keyStrokeEvent(){
        this.editor.keystrokes.set('Shift+Enter', 'enter')
    }
}
