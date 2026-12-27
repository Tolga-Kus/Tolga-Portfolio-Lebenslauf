import { Events } from './bruno-events.mjs'

export default class Keyboard
{
    constructor(target)
    {
        this.events = new Events()

        this.pressed = []
        this.controller = new AbortController()
        const options = {signal: this.controller.signal}

        // Trigger up when tab visibility changes to visible
        const clear = () =>
        {
            for(const key of this.pressed)
                this.events.trigger('up', [ key ])

            this.pressed = []
        }
        window.addEventListener('blur', clear, options)
        target.addEventListener('blur', clear, options)

        // Key down event
        target.addEventListener('keydown', (_event) =>
        {
            // On input, but not Escape key
            if(document.activeElement.matches('input, textarea, [contenteditable]') && _event.code !== 'Escape')
                return
                
            if(!this.pressed.includes(_event.code)) this.pressed.push(_event.code)
            if(!this.pressed.includes(_event.key)) this.pressed.push(_event.key)
            this.events.trigger('down', [ _event.code, _event.key, _event ])
        }, options)

        // Key up event
        target.addEventListener('keyup', (_event) =>
        {
            // Code
            const indexCode = this.pressed.indexOf(_event.code)

            if(indexCode !== -1)
                this.pressed.splice(indexCode, 1)

            // Key
            const indexKey = this.pressed.indexOf(_event.key)

            if(indexKey !== -1)
                this.pressed.splice(indexKey, 1)

            this.events.trigger('up', [ _event.code, _event.key, _event ])
        }, options)
    }
    dispose(){ this.controller.abort(); this.pressed = [] }
}
