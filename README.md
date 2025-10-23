# Tag Task Notes

Plugin para Obsidian que permite crear notas estructuradas con tags jerárquicos, gestión avanzada de tags y sincronización automática de tareas.

## Funcionalidades

### 1. Crear Notas Independientes (Ribbon Icon / Command Palette)

Crea notas estructuradas con título personalizado y vinculación automática:

- Usa el icono 📖✓ en la barra lateral o el comando "Create note"
- Ingresa el título de la nota
- Selecciona la nota padre (o usa automáticamente la nota diaria)
- Opcionalmente organiza en Área → Subárea → Proyecto
- Se crea automáticamente:
  - Nota con timestamp único (`YYMMDDHHmmss.md`)
  - Frontmatter con metadata (title, tags, parent, task-status)
  - Tag jerárquico (con emojis opcionales)
  - Task con wikilink en la nota padre

**Características avanzadas:**
- **Nota diaria automática**: Configura el plugin para usar siempre la nota diaria como padre
- **Posición de inserción flexible**: Inserta la task al inicio, al final, o bajo un heading específico
- **Respeta divisores**: Inserta correctamente después de líneas divisorias (`---`)

**Ejemplo:**
```markdown
En nota padre (2025-10-23.md):
## Tasks
---
- [ ] #💼/💻 [[251023143522|Implementar login]]  ← Se agrega automáticamente
```

### 2. Crear Notas desde Tareas (Context Menu)

Convierte tareas existentes en notas completas:

- Posiciona el cursor en una línea de tarea: `- [ ] Mi tarea`
- Click derecho → "Create note from task"
- Selecciona la ubicación jerárquica: Área → Subárea → Proyecto
- La tarea se transforma en un wikilink con tag

**Ejemplo:**
```markdown
Antes:  - [ ] Implementar login
Después: - [ ] #💼/💻 [[251023143522|Implementar login]]
```

### 3. Sincronización Bidireccional de Estados

Las tareas y sus notas mantienen sincronizado el estado automáticamente:

- **Marcar checkbox en tarea** → actualiza `task-status: true` en frontmatter
- **Cambiar `task-status` en frontmatter** → marca/desmarca checkbox en tarea
- Sincronización en tiempo real, sin intervención manual

### 4. Renombrar Tags

Renombra tags en todo el vault desde el menú contextual:

- Click derecho en cualquier tag (en editor o panel de tags)
- Selecciona "Rename tag"
- Ingresa el nuevo nombre (emojis permitidos: 🎯, 💼, etc.)
- Actualiza automáticamente:
  - Tags en contenido
  - Tags en frontmatter (YAML)
  - Tags en aliases
  - Subtags jerárquicos

**Con feedback visual:**
- Progress bar durante búsqueda y renombrado
- Posibilidad de cancelar operación
- Confirmación al finalizar con cantidad de archivos actualizados

### 5. Tags con Emojis (Opcional)

Sistema de mapeo de rutas a emojis para tags visuales:

- Define mapeo en archivo externo: `ruta :: #emoji`
- Genera automáticamente desde estructura de carpetas
- Tags se construyen con emojis en lugar de texto

**Ejemplo de emoji map:**
```
Work :: #💼
Work/Development :: #💼/💻
Work/Development/Plugin :: #💼/💻/Plugin
```

## Arquitectura

### Estructura de Directorios

```
src/
├── commands/              # Command pattern
│   ├── IndependentNoteCreator.ts
│   ├── TagRenameCommand.ts
│   └── TaskNoteCreator.ts
│
├── handlers/              # Event handlers
│   ├── EditorMenuHandler.ts
│   ├── TagPaneContextMenuHandler.ts
│   └── TaskStatusEventHandler.ts
│
├── models/                # Domain models
│   ├── Tag.ts
│   └── Replacement.ts
│
├── services/              # Business logic
│   ├── EmojiMap.ts
│   ├── FileService.ts
│   ├── TagRenaming.ts
│   ├── TaskInserter.ts
│   ├── TaskStatusSync.ts
│   ├── tags/
│   │   └── TagValidator.ts
│   └── template/
│       ├── TemplateProcessor.ts
│       ├── FrontmatterBuilder.ts
│       └── EmojiTagBuilder.ts
│
├── settings/              # Plugin settings
│   ├── Settings.ts
│   └── SettingsTab.ts
│
└── ui/                    # UI components
    ├── ConfirmModal.ts
    ├── IndependentNoteModal.ts
    ├── Progress.ts
    ├── PromptModal.ts
    ├── TaskNoteModal.ts
    └── TextInputSuggest.ts
```

### Principios de Diseño

**100% Obsidian API Nativa:**
- Sin dependencias externas (excepto `yaml` para parsing)
- Todos los modales usan `Modal`, `Setting`, `ButtonComponent` nativos
- No hay vendor lock-in

**SOLID Architecture:**
- **Single Responsibility:** Cada clase tiene una única responsabilidad
- **Dependency Injection:** Servicios inyectados en constructores
- **Command Pattern:** Comandos encapsulados y reutilizables
- **Service Layer:** Lógica de negocio separada de UI
- **Handler Pattern:** Eventos manejados externamente

**Modular y Testeable:**
- Cada servicio es independiente
- Fácil crear mocks para testing
- Responsabilidades claras y separadas

### Componentes Principales

#### Commands
- `IndependentNoteCreator`: Creación de notas independientes con título y padre personalizado
- `TaskNoteCreator`: Orquesta la creación de notas desde tareas existentes
- `TagRenameCommand`: Maneja el comando de renombrado de tags

#### Handlers
- `EditorMenuHandler`: Context menu en el editor
- `TagPaneContextMenuHandler`: Context menu en panel de tags
- `TaskStatusEventHandler`: Sincronización bidireccional de estados

#### Services

**Template:**
- `TemplateProcessor`: Procesa variables en templates ({{date}}, {{title}}, etc.)
- `FrontmatterBuilder`: Genera y mergea frontmatter YAML
- `EmojiTagBuilder`: Construye tags con emojis desde mapeo

**Tags:**
- `TagValidator`: Valida nombres de tags (permite emojis)
- `TagRenaming`: Lógica de renombrado en todo el vault
- `FileService`: Operaciones sobre archivos individuales

**Task Management:**
- `TaskInserter`: Inserta tasks en notas padre (inicio, final, o bajo heading)
- `TaskStatusSync`: Sincronización checkbox ↔ frontmatter
- `EmojiMapService`: Carga y generación de emoji maps

#### UI Components (100% Nativos)
- `IndependentNoteModal`: Modal para crear notas con título y padre personalizados
- `TaskNoteModal`: Selector jerárquico de ubicación para notas desde tareas
- `PromptModal`: Input de texto con validación
- `ConfirmModal`: Diálogo de confirmación
- `Progress`: Barra de progreso con cancelación
- `TextInputSuggest`: Autocompletado para archivos, carpetas y sugerencias contextuales

## Configuración

### Settings Disponibles

```typescript
{
  // General
  noteFolder: string,                    // Carpeta base para notas
  useTemplate: boolean,                  // Usar template personalizado
  templatePath: string,                  // Ruta al template
  
  // Métodos de activación (siempre habilitados: Command Palette y Hotkeys)
  enableContextMenu: boolean,            // Context menu en editor
  enableRibbon: boolean,                 // Icono en ribbon
  
  // Organización
  enableArea: boolean,                   // Nivel: Área
  enableSubarea: boolean,                // Nivel: Subárea (requiere Area)
  enableProject: boolean,                // Nivel: Proyecto
  
  // Tags con emojis
  enableEmojiTags: boolean,              // Usar tags con emojis
  emojiMapPath: string,                  // Ruta al emoji map
  
  // Creación de notas independientes
  useDailyNoteAsParent: boolean,         // Usar nota diaria automáticamente
  taskInsertPosition: "end" | "start" | "heading",  // Posición de inserción
  taskInsertHeading: string              // Nombre del heading (si position = "heading")
}
```

### Templates

Soporta variables en templates:

- `{{date}}` - Fecha actual (formato de Obsidian)
- `{{date:YYYY-MM-DD}}` - Fecha con formato custom
- `{{time}}` - Hora actual
- `{{time:HH:mm}}` - Hora con formato custom
- `{{title}}` - Título de la tarea
- `{{tag}}` - Tag jerárquico generado
- `{{parent}}` - Path al archivo padre

**Ejemplo de template:**
```markdown
---
created: {{date}}
modified: {{date}}
status: active
---

# {{title}}

Created from task in [[{{parent}}]]

## Notes

```

### Emoji Map

Formato del archivo de mapeo:

```
Area :: #emoji
Area/Subarea :: #emoji/emoji
Area/Subarea/Project :: #emoji/emoji/text
```

**Generación automática:**
1. Settings → "Generate Emoji Map"
2. Escanea estructura de carpetas en `noteFolder`
3. Asigna emojis aleatorios de una lista predefinida
4. Guarda en `emojiMapPath`

## Instalación

### Para Desarrollo

```bash
# Instalar dependencias
npm install

# Compilar en modo desarrollo (auto-reload)
npm run dev

# Compilar para producción
npm run build
```

### Instalar en Obsidian

1. Copia la carpeta del plugin a: `<vault>/.obsidian/plugins/tag-task-notes/`
2. Asegúrate que contenga: `main.js`, `manifest.json`, `styles.css`
3. Recarga Obsidian
4. Settings → Community Plugins → Activar plugin

## Desarrollo

### Agregar un Nuevo Comando

```typescript
// 1. Crear comando en src/commands/
export class MiComando {
  constructor(private app: App) {}
  
  getCommandDefinition(): Command {
    return {
      id: "mi-comando",
      name: "Mi Comando",
      callback: () => this.execute()
    };
  }
  
  async execute() {
    // Lógica del comando
  }
}

// 2. Registrar en main.ts
private initializeCommands() {
  this.miComando = new MiComando(this.app);
}

private registerCommands() {
  this.addCommand(this.miComando.getCommandDefinition());
}
```

### Agregar un Nuevo Servicio

```typescript
// 1. Crear servicio en src/services/
export class MiServicio {
  constructor(private app: App, private settings: PluginSettings) {}
  
  async ejecutar() {
    // Lógica del servicio
  }
}

// 2. Inicializar en main.ts
private initializeServices() {
  this.miServicio = new MiServicio(this.app, this.settings);
}
```

### Agregar un Event Handler

```typescript
// 1. Crear handler en src/handlers/
export class MiHandler {
  constructor(private app: App, private plugin: Plugin) {}
  
  register() {
    const eventRef = this.app.workspace.on("event-name", (data) => {
      this.handle(data);
    });
    this.plugin.registerEvent(eventRef);
  }
  
  private handle(data: any) {
    // Lógica del handler
  }
}

// 2. Registrar en main.ts
private initializeEventHandlers() {
  this.miHandler = new MiHandler(this.app, this);
}

private registerEventHandlers() {
  this.miHandler.register();
}
```

## Testing

El código está estructurado para facilitar testing:

```typescript
// Ejemplo de test con mocks
describe('TagValidator', () => {
  it('should allow emoji tags', () => {
    const error = TagValidator.validateTagName('🎯');
    expect(error).toBeNull();
  });
  
  it('should reject tags with spaces', () => {
    const error = TagValidator.validateTagName('my tag');
    expect(error).toContain('cannot contain spaces');
  });
});
```

## Troubleshooting

### Tags no se renombran desde el panel

Abre la consola (Cmd+Option+I / Ctrl+Shift+I) y busca logs:
```
TagPane: Extracted tag name: ...
TagPane: Creating context menu for tag: ...
```

Si no aparecen logs, el selector DOM puede haber cambiado en tu versión de Obsidian.

### Sincronización no funciona

Verifica en Settings que:
- El archivo padre tiene la estructura TTN correcta: `- [ ] #tag [[timestamp|text]]`
- El archivo hijo tiene `task-status` en frontmatter
- El timestamp coincide con el nombre del archivo hijo

### Template no se aplica

Verifica:
- `useTemplate: true` en settings
- `templatePath` apunta a un archivo `.md` existente
- El archivo template tiene formato válido

## Licencia

MIT

## Créditos

Inspirado en funcionalidades de [Tag Wrangler](https://github.com/pjeby/tag-wrangler), completamente reescrito con Obsidian API nativa.
