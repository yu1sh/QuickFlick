import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { trackViewport } from './lib/viewport';

trackViewport();
mount(App, { target: document.getElementById('app')! });
