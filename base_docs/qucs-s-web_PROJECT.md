# Qucs-S Web

## Documento maestro de definición, arquitectura y planificación

**Nombre del proyecto:** Qucs-S Web\
**Repositorio principal propuesto:** `qucs-s-web`\
**Tipo:** proyecto open source de adaptación y distribución web de
Qucs-S\
**Estado inicial:** propuesta técnica / fase de viabilidad\
**Versión del documento:** 0.1.0\
**Fecha:** 27 de noviembre de 2026\
**Proyecto de referencia:** [Qucs-S](https://github.com/ra3xdh/qucs_s)

------------------------------------------------------------------------

## 1. Resumen ejecutivo

Qucs-S Web tiene como objetivo proporcionar una versión de Qucs-S
accesible directamente desde un navegador, sin que el usuario tenga que
instalar Qucs-S, Qt ni los motores de simulación en su equipo.

La estrategia elegida es **reutilizar la interfaz y el máximo código
posible del proyecto original Qucs-S**, compilándolo para WebAssembly
mediante Qt for WebAssembly y Emscripten. No se pretende desarrollar un
editor esquemático alternativo ni reimplementar las funcionalidades de
Qucs-S desde cero.

El proyecto añadirá únicamente las capas necesarias para:

1.  Compilar y ejecutar Qucs-S en navegadores compatibles.
2.  Adaptar el acceso al sistema de archivos y la persistencia de
    proyectos.
3.  Separar la interfaz de la ejecución de los motores de simulación.
4.  Permitir simulaciones locales en el navegador cuando exista un motor
    WebAssembly compatible.
5.  Permitir simulaciones remotas mediante una API, como opción
    principal para despliegues multiusuario y escalables.
6.  Mantener una relación sostenible con el repositorio upstream de
    Qucs-S y facilitar la incorporación de sus actualizaciones.

La solución se concibe como un proyecto open source independiente,
reutilizable fuera de REMELEC. REMELEC podrá desplegarlo e integrarlo
como servicio de simulación electrónica, pero no debe convertirse en una
dependencia conceptual o técnica obligatoria del proyecto principal.

### 1.1. Principio rector

> Adaptar Qucs-S para la web, no crear otro Qucs-S.

La interfaz, el modelo de circuitos, la biblioteca de componentes, los
formatos y los flujos de trabajo originales deben conservarse siempre
que sea técnicamente viable.

### 1.2. Resultado esperado

Un usuario abre una URL, carga o crea un proyecto, utiliza el editor
esquemático original de Qucs-S, configura un análisis, ejecuta la
simulación y visualiza los resultados desde el navegador.

La ejecución de la interfaz se realiza en el cliente mediante
WebAssembly. La simulación puede realizarse:

-   **Localmente:** dentro del navegador, mediante un motor compilado a
    WebAssembly, cuando las capacidades y limitaciones del motor lo
    permitan.
-   **Remotamente:** en workers del servidor, mediante una API de
    simulación. Esta será la modalidad preferida para una plataforma
    multiusuario y escalable.

------------------------------------------------------------------------

## 2. Objetivos y alcance

### 2.1. Objetivos principales

-   [ ] Ejecutar la interfaz gráfica original de Qucs-S en un navegador
    mediante Qt WebAssembly.
-   [ ] Mantener el editor esquemático original, evitando sustituirlo
    por una UI propia.
-   [ ] Mantener la biblioteca de componentes y las propiedades de los
    componentes.
-   [ ] Conservar, en la medida de lo posible, la compatibilidad con los
    formatos de proyecto de Qucs-S.
-   [ ] Adaptar el almacenamiento y la carga de proyectos al entorno del
    navegador.
-   [ ] Desacoplar la ejecución de simuladores externos de la interfaz.
-   [ ] Implementar un mecanismo de simulación remota mediante API.
-   [ ] Investigar y, si resulta viable, ofrecer ngspice compilado a
    WebAssembly como motor local opcional.
-   [ ] Facilitar la incorporación de nuevas versiones de Qucs-S.
-   [ ] Proporcionar builds reproducibles, pruebas automatizadas y
    documentación de desarrollo.
-   [ ] Diseñar la solución para que pueda desplegarse de forma
    independiente de REMELEC.

### 2.2. Objetivos secundarios

-   Proporcionar una distribución web estática que pueda alojarse en
    cualquier servidor HTTP compatible.
-   Permitir que distintas instancias de backend atiendan trabajos de
    simulación.
-   Facilitar la incorporación futura de otros motores, como Xyce,
    siempre que sus licencias, dependencias y requisitos técnicos lo
    permitan.
-   Ofrecer una interfaz de integración estable para otros proyectos que
    quieran utilizar ngspice-WASM.
-   Disponer de una arquitectura que permita integrar autenticación,
    gestión de usuarios y almacenamiento externo sin introducir esas
    responsabilidades en el núcleo de Qucs-S.

### 2.3. Fuera de alcance inicial

No se abordará inicialmente:

-   Reescribir la interfaz gráfica con React, Vue, Svelte u otro
    framework web.
-   Crear un editor esquemático alternativo.
-   Replicar todas las funcionalidades de Qucs-S antes de disponer de
    una primera compilación funcional.
-   Garantizar compatibilidad con todos los motores y componentes desde
    la primera versión.
-   Implementar colaboración multiusuario en tiempo real sobre un mismo
    esquema.
-   Desarrollar un sistema LMS o de gestión docente.
-   Incorporar hardware de laboratorio remoto en el núcleo de Qucs-S
    Web.
-   Garantizar funcionamiento en dispositivos móviles pequeños.
-   Ejecutar código arbitrario o comandos del sistema operativo enviados
    por usuarios.

------------------------------------------------------------------------

## 3. Principios de diseño

### 3.1. Upstream first

Qucs-S debe continuar siendo el proyecto principal del que deriva la
solución. Las modificaciones propias deben ser mínimas, justificadas y
aisladas.

Siempre que sea posible:

-   Utilizar el repositorio upstream como submódulo Git o mediante un
    mecanismo equivalente de fijación de versiones.
-   Mantener los cambios propios en parches separados.
-   Evitar copiar manualmente el código upstream.
-   Evitar modificar archivos originales si la funcionalidad puede
    añadirse mediante una capa de adaptación.
-   Documentar cada parche, su motivo, su alcance y las versiones
    afectadas.
-   Probar periódicamente la aplicación contra nuevas versiones
    upstream.

### 3.2. Separación de responsabilidades

La aplicación cliente no debe responsabilizarse de la gestión de
usuarios, colas globales, cuotas, almacenamiento centralizado ni
administración de workers.

El backend no debe implementar la interfaz gráfica ni replicar el editor
de Qucs-S.

### 3.3. Escalabilidad horizontal

La distribución web debe ser estática y no requerir una sesión gráfica
de escritorio por usuario.

Los trabajos de simulación deben poder distribuirse entre workers
independientes. La arquitectura debe admitir el aumento o reducción de
workers sin modificar el frontend.

### 3.4. Seguridad por defecto

Los proyectos y netlists se consideran entradas no confiables. Ningún
usuario debe poder ejecutar comandos arbitrarios del sistema operativo,
acceder a archivos de otros usuarios ni consumir recursos ilimitados.

### 3.5. Compatibilidad verificable

No se afirmará compatibilidad total con Qucs-S hasta disponer de una
matriz de pruebas que cubra las funcionalidades correspondientes.

### 3.6. Reproducibilidad

Las versiones de Qucs-S, Qt, Emscripten, ngspice, compiladores,
dependencias y contenedores deben quedar fijadas en los builds
reproducibles.

------------------------------------------------------------------------

## 4. Arquitectura general

La arquitectura se divide en cuatro bloques principales:

1.  Cliente Qucs-S WebAssembly.
2.  Adaptadores del entorno web.
3.  Servicio de simulación remota.
4.  Motor de simulación local opcional.

### 4.1. Diagrama lógico

``` text
                         USUARIO
                            |
                         Navegador
                            |
                  HTML / JavaScript / WASM
                            |
                  +---------------------+
                  |     Qucs-S Web      |
                  |                     |
                  |  Qt6 WebAssembly    |
                  |  Qucs-S GUI         |
                  |  Editor esquemático |
                  |  Componentes        |
                  |  Gráficas           |
                  +----------+----------+
                             |
                    Adaptadores web
                             |
                +------------+------------+
                |                         |
        Simulación local           Simulación remota
        opcional                    recomendada
                |                         |
        ngspice-WASM                HTTPS / REST
                |                         |
        Ejecución navegador         Simulation API
                                          |
                                    Scheduler / Queue
                                          |
                              +-----------+-----------+
                              |                       |
                         Worker A                 Worker N
                         ngspice                   ngspice
                              |                       |
                              +-----------+-----------+
                                          |
                                  Resultados y ficheros
                                          |
                                  Almacenamiento
```

### 4.2. Cliente Qucs-S WebAssembly

Responsabilidades:

-   Ejecutar la GUI original de Qucs-S.
-   Renderizar el editor esquemático.
-   Gestionar la interacción con componentes.
-   Permitir la edición de propiedades.
-   Gestionar los proyectos en el entorno de archivos del navegador.
-   Generar o preparar los datos necesarios para la simulación.
-   Enviar solicitudes de simulación remota.
-   Recibir resultados y mostrarlos mediante los mecanismos gráficos
    originales, cuando sea posible.

Tecnologías principales:

-   C++.
-   Qt 6.
-   Qt for WebAssembly.
-   Emscripten.
-   HTML y JavaScript generados por el toolchain de Qt.

No se añadirá un framework frontend alternativo salvo que una necesidad
concreta y justificada lo requiera.

### 4.3. Adaptadores del entorno web

Se desarrollarán adaptadores específicos para resolver diferencias entre
un entorno de escritorio y el navegador:

-   Sistema de archivos.
-   Persistencia.
-   Diálogos de apertura y guardado.
-   Importación y exportación de proyectos.
-   Ejecución de simulaciones.
-   Comunicación HTTP.
-   Gestión de tareas asíncronas.
-   Notificaciones de progreso y errores.

La lógica propia debe estar separada de las clases originales de Qucs-S
siempre que sea posible.

### 4.4. Backend remoto

El backend será un servicio independiente. Su diseño debe permitir
desplegarlo en contenedores y escalar workers horizontalmente.

Responsabilidades:

-   Recibir trabajos de simulación.
-   Validar entradas.
-   Aplicar cuotas y límites.
-   Crear entornos de ejecución aislados.
-   Ejecutar el motor SPICE.
-   Recoger resultados.
-   Gestionar el estado de los trabajos.
-   Permitir la descarga de resultados.
-   Mantener el aislamiento entre usuarios y proyectos.

### 4.5. Simulación local opcional

ngspice compilado a WebAssembly podrá ofrecerse como modo local si se
demuestra que:

-   La compilación es técnicamente viable.
-   Las funciones necesarias por Qucs-S están disponibles.
-   El rendimiento y la memoria son aceptables.
-   La API de integración es estable.
-   Las limitaciones del navegador están documentadas.

No se debe hacer depender la primera versión funcional de Qucs-S Web de
la finalización de ngspice-WASM.

------------------------------------------------------------------------

## 5. Relación con los proyectos upstream

### 5.1. Qucs-S

Repositorio: https://github.com/ra3xdh/qucs_s

Qucs-S es la aplicación principal cuya interfaz y funcionalidades se
pretenden reutilizar.

Antes de modificar el proyecto se debe auditar:

-   Sistema de build y CMake.
-   Versión y módulos de Qt utilizados.
-   Dependencias externas.
-   Bibliotecas enlazadas.
-   Uso de APIs específicas del sistema operativo.
-   Gestión de ficheros y rutas.
-   Uso de `QProcess` y ejecución de programas externos.
-   Integración con motores de simulación.
-   Formatos de esquemas, símbolos, datasets y diagramas.
-   Recursos, plugins y bibliotecas de componentes.
-   Funcionalidades que no puedan trasladarse al navegador.

### 5.2. Qt for WebAssembly

Documentación: https://doc.qt.io/qt-6/wasm.html

Se utilizará Qt for WebAssembly como vía para compilar la aplicación Qt
al navegador.

La versión de Qt y la versión de Emscripten deben seleccionarse como
pareja compatible y fijarse en la configuración del proyecto.

No se debe asumir que todos los módulos de Qt ni todas las APIs
utilizadas por Qucs-S están disponibles o funcionan de la misma manera
en WebAssembly.

### 5.3. ngspice

Repositorio: https://github.com/ngspice/ngspice

ngspice será el motor de referencia para la primera integración de
simulación.

Se deben estudiar dos formas de ejecución:

-   Ejecución como proceso o servicio aislado en el servidor.
-   Ejecución compilada a WebAssembly en el navegador.

Para el backend, evaluar tanto la ejecución mediante procesos
independientes como la API de biblioteca compartida de ngspice. La
elección debe priorizar aislamiento, estabilidad, reproducibilidad y
control de recursos.

### 5.4. Implementaciones existentes de ngspice-WASM

Se deben auditar antes de desarrollar una compilación propia:

-   https://github.com/wokwi/ngspice-wasm
-   https://github.com/SpiceSharp/ngspice_wasm (verificar
    disponibilidad, estado y URL del proyecto antes de adoptarlo)

La auditoría debe comprobar:

-   Estado de mantenimiento.
-   Commit o versión de ngspice utilizada.
-   Versión de Emscripten.
-   Parches propios.
-   Licencia.
-   API pública.
-   Forma de entrada del netlist.
-   Gestión de archivos.
-   Salida de resultados.
-   Soporte de modelos y análisis.
-   Limitaciones documentadas.
-   Pruebas y ejemplos.
-   Facilidad para actualizar ngspice upstream.

No se adoptará una dependencia únicamente porque produzca un archivo
WASM. Debe ser integrable, mantenible y suficientemente completa para
los casos de uso previstos.

------------------------------------------------------------------------

## 6. Repositorios y componentes de software

Se propone separar tres repositorios, aunque el desarrollo puede
comenzar con un monorepo temporal o un repositorio principal que
incorpore los otros como submódulos.

### 6.1. Repositorio principal: `qucs-s-web`

Responsabilidad: adaptación y distribución de Qucs-S para navegador.

Estructura propuesta:

``` text
qucs-s-web/
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── SECURITY.md
├── CITATION.cff
├── CMakeLists.txt
├── upstream/
│   └── qucs_s/                 # submódulo o checkout fijado
├── patches/
│   ├── README.md
│   ├── 0001-wasm-build.patch
│   ├── 0002-browser-filesystem.patch
│   └── 0003-remote-simulation.patch
├── cmake/
│   ├── Toolchain/
│   └── modules/
├── emscripten/
│   ├── build.sh
│   ├── environment.sh
│   └── qt-config.md
├── adapters/
│   ├── filesystem/
│   ├── simulation/
│   └── browser/
├── web/
│   ├── index.html
│   └── deployment/
├── tests/
│   ├── build/
│   ├── smoke/
│   ├── projects/
│   └── simulation/
├── docs/
│   ├── TECHNICAL_DESIGN.md
│   ├── BUILDING.md
│   ├── COMPATIBILITY.md
│   ├── UPSTREAM_SYNC.md
│   └── SECURITY.md
└── scripts/
    ├── update-upstream.sh
    ├── apply-patches.sh
    └── verify-build.sh
```

La estructura es orientativa. Debe ajustarse a la estructura real del
repositorio de Qucs-S y a la forma más limpia de integrar los cambios.

### 6.2. Subproyecto: `ngspice-wasm`

Responsabilidad: proporcionar una compilación reproducible de ngspice
para WebAssembly y una API reutilizable desde JavaScript.

Estructura propuesta:

``` text
ngspice-wasm/
├── README.md
├── LICENSE
├── CITATION.cff
├── upstream/
│   └── ngspice/
├── emscripten/
│   ├── build.sh
│   ├── toolchain.md
│   └── configuration/
├── patches/
├── src/
│   ├── api/
│   ├── bindings/
│   ├── filesystem/
│   └── runtime/
├── examples/
│   ├── dc/
│   ├── ac/
│   └── transient/
├── tests/
│   ├── netlists/
│   ├── regression/
│   └── browser/
├── dist/
└── docs/
    ├── API.md
    ├── BUILDING.md
    ├── LIMITATIONS.md
    └── UPSTREAM.md
```

La API pública debe permitir, como mínimo:

-   Inicializar el motor.
-   Crear o limpiar un entorno de ejecución.
-   Cargar un netlist y los modelos requeridos.
-   Ejecutar una simulación.
-   Capturar errores y mensajes.
-   Obtener resultados en un formato documentado.
-   Cancelar una ejecución cuando sea técnicamente posible.
-   Liberar recursos.

Se debe evitar exponer una consola de comandos arbitrarios como interfaz
pública. La API debe proporcionar operaciones estructuradas y validar
las entradas.

### 6.3. Backend: `remelec-simulation-backend`

Responsabilidad: ejecución centralizada de simulaciones y gestión de
trabajos.

Estructura orientativa:

``` text
remelec-simulation-backend/
├── README.md
├── api/
├── scheduler/
├── queue/
├── workers/
│   ├── ngspice/
│   └── xyce/
├── storage/
├── security/
├── deployment/
│   ├── docker/
│   └── compose/
├── tests/
└── docs/
    ├── API.md
    ├── SECURITY.md
    ├── SCALING.md
    └── OPERATIONS.md
```

Este backend puede ser desarrollado y desplegado por REMELEC, pero sus
interfaces deben estar documentadas para permitir integraciones
externas.

------------------------------------------------------------------------

## 7. Compilación de Qucs-S para WebAssembly

### 7.1. Primera prueba: compilación sin modificaciones funcionales

El primer objetivo no es que Qucs-S simule, sino comprobar que la
aplicación puede compilar y arrancar en el navegador.

Secuencia:

1.  Seleccionar una versión concreta de Qucs-S.
2.  Identificar la versión de Qt compatible.
3.  Instalar la versión de Emscripten exigida por esa versión de Qt.
4.  Configurar el entorno de compilación.
5.  Intentar compilar el proyecto original sin parches funcionales.
6.  Registrar errores de CMake, dependencias y APIs no soportadas.
7.  Crear los parches mínimos necesarios para conseguir un build.
8.  Publicar una página de prueba que arranque la aplicación.
9.  Verificar el renderizado y la interacción básica del editor.

Criterio de aceptación:

-   La aplicación se carga en un navegador de escritorio compatible.
-   Se muestra la interfaz original de Qucs-S.
-   No se requiere escritorio remoto.
-   No se necesita instalar software en el equipo del usuario.
-   Se documentan las funcionalidades que no arrancan o no están
    disponibles.

### 7.2. Toolchain reproducible

Se debe fijar:

-   Versión de Qucs-S y commit.
-   Versión de Qt.
-   Versión de Emscripten.
-   Versión de CMake.
-   Compilador y herramientas auxiliares.
-   Dependencias y versiones.
-   Opciones de compilación.
-   Opciones de enlazado y configuración de memoria.

Los builds de desarrollo y producción deben estar diferenciados.

### 7.3. Compatibilidad de Qt

Auditar los módulos utilizados por Qucs-S y comprobar su disponibilidad
en la versión de Qt WebAssembly seleccionada.

No asumir que un módulo disponible en Qt nativo está necesariamente
disponible en la configuración WebAssembly.

------------------------------------------------------------------------

## 8. Sistema de archivos y proyectos

El navegador no ofrece un sistema de archivos tradicional. Es necesario
definir una estrategia explícita.

### 8.1. Requisitos

-   Crear proyectos.
-   Abrir proyectos.
-   Guardar cambios.
-   Importar proyectos existentes.
-   Exportar proyectos.
-   Gestionar símbolos y modelos asociados.
-   Evitar pérdida de datos al cerrar o recargar la pestaña.
-   Mantener compatibilidad con los formatos originales.

### 8.2. Estrategia inicial

Implementar primero un flujo de importación/exportación mediante el
sistema de archivos virtual de Emscripten y las capacidades de
descarga/subida del navegador.

Posteriormente, evaluar persistencia en IndexedDB mediante las
capacidades de Emscripten, verificando el comportamiento real en los
navegadores objetivo.

### 8.3. Estrategia futura

El backend podrá ofrecer almacenamiento centralizado por usuario o
proyecto.

La aplicación debe poder funcionar en dos modos:

-   **Local:** proyectos almacenados en el navegador o
    importados/exportados por el usuario.
-   **Remoto:** proyectos gestionados mediante una API y almacenamiento
    centralizado.

No se debe introducir una dependencia obligatoria del backend para abrir
la interfaz o editar un circuito.

### 8.4. Compatibilidad

Crear proyectos de referencia con:

-   Circuitos RC y RL.
-   Divisores resistivos.
-   Diodos.
-   Transistores.
-   Amplificadores operacionales.
-   Subcircuitos.
-   Modelos externos.
-   Distintos tipos de análisis.

Probar apertura, edición, guardado y reapertura en Qucs-S de escritorio
y Qucs-S Web.

------------------------------------------------------------------------

## 9. Arquitectura de simulación

### 9.1. Problema

La aplicación de escritorio puede ejecutar programas externos y utilizar
APIs del sistema operativo. Un módulo WebAssembly ejecutado en el
navegador no puede lanzar procesos arbitrarios mediante `QProcess`.

Por tanto, el mecanismo de ejecución debe adaptarse.

### 9.2. Interfaz de abstracción

Se debe diseñar una interfaz interna de ejecución que desacople Qucs-S
del mecanismo concreto de simulación.

Conceptualmente:

``` text
SimulationRequest
    |
    v
SimulationProvider
    |
    +---- LocalWasmProvider
    |
    +---- RemoteApiProvider
    |
    +---- UnsupportedProvider
```

La interfaz debe permitir que el código que solicita una simulación no
tenga que conocer si el motor está en el navegador o en el servidor.

La API concreta debe adaptarse a los patrones reales del código de
Qucs-S. No se debe imponer esta abstracción si la arquitectura original
permite una integración más sencilla y menos invasiva.

### 9.3. Flujo de simulación remota

``` text
1. El usuario configura el análisis.
2. Qucs-S prepara el netlist.
3. El adaptador valida y empaqueta los archivos.
4. El cliente envía la solicitud a Simulation API.
5. El backend valida usuario, cuota y contenido.
6. El scheduler asigna el trabajo a un worker.
7. El worker ejecuta ngspice en un entorno aislado.
8. El worker recoge datasets, logs y errores.
9. El backend registra el estado y almacena los resultados.
10. El cliente recibe el resultado.
11. Qucs-S carga y visualiza los datos.
```

### 9.4. API conceptual

Ejemplo orientativo, no contrato definitivo:

``` http
POST /api/v1/simulations
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

Contenido:

-   Netlist.
-   Modelos y archivos auxiliares permitidos.
-   Configuración de ejecución.
-   Identificador de proyecto.
-   Identificador de correlación.

Respuesta:

``` json
{
  "job_id": "opaque-job-id",
  "status": "queued"
}
```

Consultar estado:

``` http
GET /api/v1/simulations/{job_id}
```

Respuesta:

``` json
{
  "job_id": "opaque-job-id",
  "status": "running",
  "progress": null
}
```

Descargar resultados:

``` http
GET /api/v1/simulations/{job_id}/results
```

Los estados mínimos serán:

-   `queued`
-   `running`
-   `succeeded`
-   `failed`
-   `cancelled`
-   `expired`

No se debe inventar un porcentaje de progreso cuando el motor no
proporcione información fiable.

### 9.5. Formato de resultados

El formato de intercambio debe ser independiente del motor cuando sea
posible.

Evaluar:

-   Archivos nativos de dataset de Qucs-S.
-   Formatos de salida de ngspice.
-   CSV para señales y barridos.
-   JSON para metadatos, unidades, nombres y estructura.

No se debe convertir toda la salida a JSON sin evaluar el tamaño: para
resultados voluminosos pueden ser preferibles archivos binarios o
formatos tabulares.

### 9.6. Ejecución aislada

Cada trabajo debe ejecutarse con:

-   Directorio de trabajo exclusivo.
-   Identidad y permisos limitados.
-   Límites de CPU.
-   Límites de memoria.
-   Tiempo máximo de ejecución.
-   Límite de tamaño de archivos.
-   Límite de salida.
-   Sin acceso innecesario a red.
-   Sistema de archivos limitado al espacio de trabajo.
-   Limpieza garantizada al finalizar o expirar.

Los netlists y modelos externos deben considerarse contenido no
confiable.

------------------------------------------------------------------------

## 10. Subproyecto ngspice-WASM

### 10.1. Objetivo

Crear una distribución reproducible de ngspice compilado a WebAssembly y
una API que permita utilizarlo desde aplicaciones web.

Debe ser un componente independiente de Qucs-S Web.

### 10.2. Estrategia

Antes de implementar:

1.  Auditar implementaciones existentes.
2.  Fijar una versión upstream de ngspice.
3.  Revisar dependencias y bibliotecas.
4.  Comprobar qué partes pueden compilarse con Emscripten.
5.  Identificar dependencias no disponibles.
6.  Determinar las funcionalidades de simulación que pueden probarse.
7.  Definir la API JavaScript/C.
8.  Crear una compilación mínima.
9.  Añadir pruebas de regresión.
10. Documentar limitaciones.

### 10.3. Casos de prueba mínimos

-   Análisis DC.
-   Análisis AC.
-   Análisis transitorio.
-   Barridos paramétricos, si están soportados.
-   Modelos de diodos.
-   Modelos de transistores.
-   Subcircuitos.
-   Modelos incluidos en archivos externos.
-   Errores de sintaxis.
-   Cancelación y liberación de recursos.

### 10.4. API propuesta

La API debe ser asíncrona desde JavaScript y no bloquear el hilo
principal del navegador.

Operaciones conceptuales:

``` javascript
const engine = await NgspiceWasm.create();

const result = await engine.simulate({
  netlist: "...",
  files: []
});

console.log(result.status);
console.log(result.outputs);

engine.dispose();
```

Este ejemplo es ilustrativo. No representa una API existente ni debe
implementarse literalmente sin estudiar las limitaciones de Emscripten y
ngspice.

### 10.5. Workers del navegador

Evaluar Web Workers para ejecutar el motor sin bloquear la interfaz.

La viabilidad de pthreads y SharedArrayBuffer depende de los requisitos
de aislamiento y cabeceras HTTP del navegador. No se deben activar de
forma predeterminada sin documentar sus implicaciones de despliegue.

### 10.6. Licencia y atribución

ngspice y sus dependencias tienen sus propias condiciones de licencia.
Se debe revisar la licencia de cada componente y conservar avisos de
copyright, textos de licencia y atribuciones.

No se debe asumir que el proyecto completo tiene una única licencia por
el hecho de distribuirlo junto a Qucs-S.

------------------------------------------------------------------------

## 11. Backend escalable de simulación

### 11.1. Componentes

-   API HTTP.
-   Autenticación y autorización.
-   Validación de solicitudes.
-   Cola de trabajos.
-   Scheduler.
-   Workers de simulación.
-   Almacenamiento de proyectos.
-   Almacenamiento de resultados.
-   Registro y observabilidad.

### 11.2. Diseño inicial

Comenzar con una arquitectura sencilla:

-   Un servicio API.
-   Una cola.
-   Uno o varios workers en contenedores.
-   Almacenamiento persistente.
-   Base de datos para metadatos y estados.

La tecnología concreta de cola y base de datos se elegirá en función de
la carga y de las necesidades de operación. No introducir Kubernetes,
una base de datos distribuida o múltiples servicios innecesarios en la
primera versión.

### 11.3. Escalabilidad

El worker debe ser stateless respecto a la aplicación: recibe un
trabajo, obtiene sus entradas, ejecuta, publica resultados y termina.

El almacenamiento de proyectos y resultados debe ser externo al
contenedor del worker.

La capacidad se incrementará añadiendo workers.

### 11.4. Cuotas

Definir límites configurables por usuario o grupo:

-   Simulaciones concurrentes.
-   CPU máxima.
-   Memoria máxima.
-   Duración máxima.
-   Tamaño máximo del proyecto.
-   Número de archivos auxiliares.
-   Tamaño máximo de resultados.
-   Número de trabajos en cola.

### 11.5. Observabilidad

Registrar:

-   Identificador del trabajo.
-   Usuario o principal técnico.
-   Versión del motor.
-   Tiempo de espera.
-   Tiempo de ejecución.
-   Consumo de recursos.
-   Resultado.
-   Código de error.
-   Tamaño de entradas y salidas.

Evitar almacenar tokens, secretos o contenido sensible innecesario en
los logs.

------------------------------------------------------------------------

## 12. Seguridad

La seguridad debe formar parte del diseño inicial.

### 12.1. Riesgos principales

-   Netlists maliciosos o diseñados para consumir recursos excesivos.
-   Modelos externos manipulados.
-   Acceso a archivos fuera del directorio de trabajo.
-   Ejecución de comandos arbitrarios.
-   Denegación de servicio por simulaciones intensivas.
-   Acceso cruzado entre proyectos y usuarios.
-   Exposición de tokens.
-   Dependencias comprometidas.
-   Resultados o archivos de gran tamaño.

### 12.2. Controles

-   No ejecutar comandos arbitrarios proporcionados por el cliente.
-   No permitir rutas de archivos fuera del espacio de trabajo.
-   No montar el socket Docker en workers.
-   Ejecutar workers con usuario no privilegiado.
-   Aplicar límites de recursos.
-   Limitar acceso de red.
-   Validar tipos y tamaños de archivos.
-   Aplicar cuotas.
-   Aislar los trabajos.
-   Usar HTTPS.
-   Proteger credenciales.
-   Mantener dependencias actualizadas.
-   Escanear imágenes de contenedores.
-   Probar explícitamente los límites de aislamiento.

### 12.3. Funcionalidades de Qucs-S no trasladables

Las funciones que ejecuten comandos externos, scripts arbitrarios o
utilidades del sistema deben deshabilitarse o rediseñarse en el entorno
web.

No se debe intentar emular indiscriminadamente todas las capacidades de
un escritorio dentro del navegador.

------------------------------------------------------------------------

## 13. Compatibilidad funcional

Se creará una matriz de compatibilidad que se actualizará conforme
avance el proyecto.

  Funcionalidad                Objetivo inicial     Estado
  ---------------------------- -------------------- ---------------------
  Arranque de GUI              Sí                   Pendiente
  Editor esquemático           Sí                   Pendiente
  Añadir componentes           Sí                   Pendiente
  Editar propiedades           Sí                   Pendiente
  Conectar componentes         Sí                   Pendiente
  Guardar esquema              Sí                   Pendiente
  Abrir esquema                Sí                   Pendiente
  Importar/exportar proyecto   Sí                   Pendiente
  Biblioteca de componentes    Evaluar              Pendiente
  Modelos externos             Evaluar              Pendiente
  Análisis DC                  Sí, remoto primero   Pendiente
  Análisis AC                  Sí, remoto primero   Pendiente
  Análisis transitorio         Sí, remoto primero   Pendiente
  Gráficas                     Sí                   Pendiente
  Subcircuitos                 Evaluar              Pendiente
  Xyce                         Futuro               No iniciado
  Scripts externos             No por defecto       Excluido
  Integración con hardware     Futuro / REMELEC     Excluido del núcleo

Cada funcionalidad debe tener un caso de prueba reproducible y un
resultado esperado.

------------------------------------------------------------------------

## 14. Pruebas y calidad

### 14.1. Pruebas de compilación

-   Compilación limpia desde un entorno reproducible.
-   Compilación con caché.
-   Detección de dependencias no soportadas.
-   Verificación de artefactos generados.

### 14.2. Pruebas de navegador

Probar inicialmente navegadores de escritorio actuales basados en
Chromium y Firefox. Añadir Safari cuando se haya validado el soporte de
la combinación Qt/Emscripten elegida.

Comprobar:

-   Carga de la aplicación.
-   Renderizado.
-   Entrada de teclado.
-   Ratón.
-   Menús y diálogos.
-   Redimensionado.
-   Gestión de memoria.
-   Descarga y carga de archivos.
-   Persistencia.
-   Recuperación de errores.

### 14.3. Pruebas de simulación

Comparar resultados de Qucs-S de escritorio y Qucs-S Web para los mismos
proyectos y versiones de motor.

Las comparaciones deben usar tolerancias numéricas justificadas, no
igualdad binaria obligatoria.

### 14.4. Pruebas de regresión

Mantener una colección versionada de circuitos de referencia. Cada
cambio de Qucs-S, Qt, Emscripten o ngspice debe ejecutar la batería de
pruebas correspondiente.

### 14.5. Pruebas de carga

Medir:

-   Usuarios con la aplicación abierta.
-   Simulaciones concurrentes.
-   Tiempo de espera.
-   Tiempo de ejecución.
-   Memoria por worker.
-   CPU por worker.
-   Tamaño de resultados.
-   Comportamiento al cancelar trabajos.
-   Comportamiento al reiniciar workers.

------------------------------------------------------------------------

## 15. Integración continua y distribución

### 15.1. CI

El pipeline debe:

1.  Obtener la versión fijada de Qucs-S.
2.  Preparar la toolchain.
3.  Aplicar los parches.
4.  Compilar.
5.  Ejecutar pruebas.
6.  Generar artefactos web.
7.  Publicar artefactos de prueba.
8.  Generar metadatos de versiones y licencias.

### 15.2. Versionado

Se recomienda versionado semántico para Qucs-S Web:

-   `MAJOR`: cambios incompatibles en la integración o API.
-   `MINOR`: nuevas funcionalidades compatibles.
-   `PATCH`: correcciones y actualizaciones compatibles.

Registrar separadamente las versiones de:

-   Qucs-S upstream.
-   Qt.
-   Emscripten.
-   ngspice.
-   Backend API.
-   Adaptadores.

### 15.3. Distribución

El frontend debe poder distribuirse como archivos estáticos:

-   HTML.
-   JavaScript.
-   WASM.
-   Recursos y datos de Qt.

El servidor web debe configurarse para servir correctamente archivos
WebAssembly y los tipos MIME necesarios.

Si se utilizan pthreads o funcionalidades que requieren aislamiento de
origen, configurar y probar las cabeceras correspondientes, como COOP y
COEP, según los requisitos concretos del build.

### 15.4. Caché

Los artefactos versionados pueden utilizar caché de larga duración. El
HTML de entrada debe permitir descubrir nuevas versiones sin quedar
bloqueado por una caché antigua.

------------------------------------------------------------------------

## 16. Actualización del upstream

Este proceso es esencial para evitar que Qucs-S Web se convierta en un
fork difícil de mantener.

### 16.1. Política

-   Seguir el repositorio upstream.
-   No modificar directamente la historia del upstream.
-   Mantener parches pequeños.
-   Documentar las modificaciones.
-   Evitar cambios cosméticos.
-   Incorporar correcciones upstream siempre que sean aplicables.
-   Mantener una rama de integración verificable.

### 16.2. Procedimiento

``` text
1. Detectar nueva versión upstream.
2. Revisar changelog y commits.
3. Actualizar referencia upstream.
4. Aplicar parches propios.
5. Resolver conflictos.
6. Compilar con la toolchain fijada.
7. Ejecutar pruebas de GUI.
8. Ejecutar pruebas de simulación.
9. Actualizar matriz de compatibilidad.
10. Publicar versión de Qucs-S Web.
```

### 16.3. Automatización

Se puede añadir una comprobación periódica de nuevas versiones upstream
y abrir una incidencia o pull request de actualización. No se debe
publicar automáticamente una versión nueva sin superar las pruebas.

------------------------------------------------------------------------

## 17. Licencias y propiedad intelectual

Este proyecto integra software con licencias propias. Antes de publicar
binarios o código derivado se debe realizar una revisión formal de
licencias.

Revisar como mínimo:

-   Qucs-S.
-   Qt y sus módulos.
-   Emscripten.
-   ngspice.
-   Bibliotecas adicionales.
-   Modelos de componentes de terceros.
-   Recursos gráficos y documentación.

La licencia del repositorio principal no debe atribuirse automáticamente
a todos los componentes incluidos.

### 17.1. Qucs-S

Comprobar el fichero de licencia y los avisos del commit upstream
concreto que se incorpore. El proyecto se ha identificado en las
conversaciones de diseño como GPL-2.0, pero la licencia y los avisos
efectivos deben verificarse antes de distribuir.

### 17.2. Qt

Comprobar qué módulos se utilizan y bajo qué modalidad se distribuyen.
No asumir que todos los módulos de Qt tienen las mismas condiciones.

### 17.3. ngspice-WASM

Mantener los avisos de copyright y licencia de ngspice y de cualquier
dependencia. Documentar los parches y el procedimiento para reconstruir
los artefactos.

### 17.4. Distribución de binarios

Incluir los avisos, textos de licencia, atribuciones y código fuente
correspondiente exigidos por cada licencia aplicable.

Este documento no sustituye una revisión jurídica de las condiciones de
distribución.

------------------------------------------------------------------------

## 18. Roadmap y paquetes de trabajo

### WP0 --- Gestión y definición

**Objetivo:** establecer el proyecto, alcance, decisiones y metodología.

Entregables:

-   Documento maestro.
-   README.
-   ADR de arquitectura.
-   Política de contribución.
-   Registro de riesgos.
-   Política de versiones.
-   Repositorios iniciales.

Criterio de salida: alcance y arquitectura aprobados.

### WP1 --- Auditoría de Qucs-S

**Objetivo:** identificar la viabilidad real de compilar y ejecutar
Qucs-S con Qt WebAssembly.

Tareas:

-   Analizar CMake.
-   Identificar dependencias.
-   Localizar llamadas a procesos.
-   Analizar sistema de archivos.
-   Identificar APIs no disponibles.
-   Analizar motores.
-   Identificar clases de integración.
-   Crear informe de compatibilidad.

Entregables:

-   `UPSTREAM_AUDIT.md`.
-   Mapa de dependencias.
-   Inventario de incompatibilidades.
-   Propuesta de parches.

Criterio de salida: plan técnico de compilación y adaptación.

### WP2 --- Toolchain y compilación WebAssembly

**Objetivo:** compilar y arrancar Qucs-S en el navegador.

Tareas:

-   Preparar Qt y Emscripten.
-   Configurar CMake.
-   Adaptar dependencias.
-   Crear scripts reproducibles.
-   Generar artefactos.
-   Publicar página de prueba.
-   Probar navegadores.

Entregables:

-   Build reproducible.
-   Aplicación arrancando en navegador.
-   `BUILDING.md`.
-   Lista de limitaciones.

Criterio de salida: interfaz original visible y utilizable en el
navegador.

### WP3 --- Editor y sistema de archivos

**Objetivo:** conseguir que el flujo de edición básico funcione.

Tareas:

-   Probar herramientas del editor.
-   Añadir componentes.
-   Editar propiedades.
-   Conectar nodos.
-   Abrir y guardar.
-   Importar y exportar.
-   Probar persistencia.
-   Validar compatibilidad de proyectos.

Entregables:

-   Editor funcional.
-   Gestión básica de proyectos.
-   Casos de prueba.
-   Matriz de compatibilidad inicial.

Criterio de salida: circuito creado, guardado, cerrado y vuelto a abrir.

### WP4 --- ngspice-WASM

**Objetivo:** estudiar y producir una compilación independiente de
ngspice para navegador.

Tareas:

-   Auditar implementaciones existentes.
-   Fijar upstream.
-   Preparar Emscripten.
-   Compilar un primer prototipo.
-   Diseñar API.
-   Implementar gestión de archivos.
-   Ejecutar casos DC, AC y transitorio.
-   Añadir pruebas.
-   Documentar limitaciones.

Entregables:

-   Repositorio `ngspice-wasm`.
-   Artefactos reproducibles.
-   API documentada.
-   Ejemplos y pruebas.

Criterio de salida: ejecutar simulaciones de referencia desde JavaScript
en navegador.

Este WP puede avanzar en paralelo con WP2 y WP3, pero no debe bloquear
el primer prototipo de Qucs-S Web.

### WP5 --- Adaptador de simulación remota

**Objetivo:** desacoplar Qucs-S de la ejecución local de programas
externos.

Tareas:

-   Identificar punto de entrada de simulación.
-   Diseñar proveedor de simulación.
-   Implementar cliente API.
-   Gestionar peticiones asíncronas.
-   Gestionar progreso, errores y cancelación.
-   Recuperar resultados.
-   Integrar datasets con Qucs-S.

Entregables:

-   Adaptador remoto.
-   Contrato de API.
-   Pruebas de integración.

Criterio de salida: iniciar una simulación desde Qucs-S Web y visualizar
el resultado remoto.

### WP6 --- Backend y workers

**Objetivo:** proporcionar infraestructura de simulación multiusuario.

Tareas:

-   API.
-   Cola.
-   Scheduler.
-   Worker ngspice.
-   Almacenamiento.
-   Aislamiento.
-   Cuotas.
-   Observabilidad.
-   Pruebas de concurrencia.

Entregables:

-   Backend desplegable.
-   Worker aislado.
-   Documentación de operación.
-   Pruebas de carga iniciales.

Criterio de salida: múltiples trabajos ejecutándose de forma aislada y
distribuida.

### WP7 --- Integración completa y seguridad

**Objetivo:** integrar cliente, backend y almacenamiento.

Tareas:

-   Autenticación.
-   Autorización.
-   Gestión de proyectos.
-   Persistencia.
-   Límites de recursos.
-   Seguridad de archivos.
-   Pruebas de aislamiento.
-   Recuperación ante fallos.

Entregables:

-   Sistema integrado.
-   Informe de seguridad.
-   Matriz de pruebas.
-   Guía de despliegue.

Criterio de salida: flujo completo de edición y simulación multiusuario.

### WP8 --- Publicación y mantenimiento

**Objetivo:** preparar una primera versión pública mantenible.

Tareas:

-   Documentación de usuario.
-   Documentación de desarrollo.
-   CI/CD.
-   Publicación.
-   Versionado.
-   Política de soporte.
-   Procedimiento de actualización upstream.
-   Ejemplos.

Entregables:

-   Release inicial.
-   Sitio de documentación.
-   Guía de contribución.
-   Procedimiento de actualización.

Criterio de salida: terceros pueden compilar, desplegar y utilizar el
proyecto siguiendo la documentación.

------------------------------------------------------------------------

## 19. Hitos de aceptación

  Hito   Resultado verificable
  ------ -------------------------------------------
  M1     Qucs-S arranca en navegador mediante WASM
  M2     Editor esquemático operativo
  M3     Proyecto creado, guardado y reabierto
  M4     ngspice-WASM ejecuta casos de referencia
  M5     Qucs-S Web envía una simulación remota
  M6     Resultados remotos visualizados en Qucs-S
  M7     Backend ejecuta varios trabajos aislados
  M8     Actualización upstream reproducible
  M9     Primera versión pública documentada

No se debe avanzar de un hito al siguiente ocultando fallos del
anterior. Las limitaciones deben registrarse y aceptarse explícitamente.

------------------------------------------------------------------------

## 20. Riesgos técnicos y mitigaciones

  -----------------------------------------------------------------------
  Riesgo                  Impacto                 Mitigación
  ----------------------- ----------------------- -----------------------
  Dependencias Qt no      Alto                    Auditoría y prototipo
  compatibles                                     temprano

  Uso intensivo de        Alto                    Adaptador de ejecución
  QProcess                                        

  Acceso al sistema de    Alto                    Capa de archivos web
  archivos                                        

  Funcionalidades de      Medio/alto              Matriz de
  escritorio no                                   compatibilidad
  disponibles                                     

  Cambios frecuentes en   Alto                    Parches mínimos y CI
  upstream                                        

  ngspice no compila      Medio/alto              Auditar implementación
  íntegramente                                    existente y limitar
                                                  alcance

  Rendimiento WASM        Medio                   Simulación remota
  insuficiente                                    

  Resultados              Alto                    Pruebas de regresión
  incompatibles                                   numérica

  Consumo excesivo de     Alto                    Cuotas y aislamiento
  recursos                                        

  Ataques mediante        Alto                    Sandboxing y validación
  netlists/modelos                                

  Diferencias entre       Medio                   Matriz de navegadores
  navegadores                                     

  Licencias incompatibles Alto                    Auditoría de
  o mal atribuidas                                dependencias
  -----------------------------------------------------------------------

### 20.1. Riesgo crítico: viabilidad de Qt WebAssembly

La mayor incertidumbre del proyecto es la compatibilidad real de Qucs-S
con Qt WebAssembly.

No se debe invertir en el backend ni en una adaptación extensa antes de
comprobar:

-   Que el proyecto puede compilar.
-   Que la GUI arranca.
-   Que el editor puede interactuar con normalidad.
-   Que las dependencias esenciales están disponibles.

Si la interfaz no puede trasladarse con cambios razonables, se debe
revisar el alcance antes de continuar. No se sustituirá automáticamente
por un editor propio, porque eso contradice el principio rector del
proyecto.

------------------------------------------------------------------------

## 21. Primer sprint: tareas concretas

El primer sprint debe centrarse exclusivamente en obtener información
técnica y una primera compilación.

### Tarea 1 --- Preparar repositorio

-   Crear `qucs-s-web`.
-   Añadir README provisional.
-   Añadir este documento como `PROJECT.md` o `docs/PROJECT.md`.
-   Registrar Qucs-S como submódulo o dependencia fijada.
-   Crear estructura inicial de documentación.
-   Añadir licencia y avisos provisionales tras revisar upstream.

### Tarea 2 --- Registrar versiones

Crear `toolchain.lock` o manifiesto equivalente con:

-   Commit de Qucs-S.
-   Versión de Qt.
-   Versión de Emscripten.
-   Versión de CMake.
-   Sistema operativo de build.
-   Dependencias.
-   Opciones de compilación.

### Tarea 3 --- Auditar el build

-   Leer `CMakeLists.txt`.
-   Identificar dependencias Qt.
-   Identificar dependencias externas.
-   Localizar llamadas a `QProcess`.
-   Localizar operaciones de archivos.
-   Identificar ejecutables externos requeridos.
-   Registrar APIs incompatibles.

### Tarea 4 --- Prototipo mínimo

-   Preparar entorno Qt WebAssembly.
-   Intentar compilar upstream sin cambios.
-   Registrar errores.
-   Corregir únicamente lo imprescindible para compilar.
-   Generar artefactos.
-   Servirlos mediante un servidor HTTP local.
-   Abrir la aplicación en navegador.

### Tarea 5 --- Informe de resultados

Crear `docs/FEASIBILITY_REPORT.md` con:

-   Entorno utilizado.
-   Versiones.
-   Comandos reproducibles.
-   Errores encontrados.
-   Parches aplicados.
-   Funcionalidades disponibles.
-   Funcionalidades no disponibles.
-   Siguiente conjunto de cambios.
-   Decisión de continuar, modificar o detener.

### Criterio de éxito del primer sprint

Una compilación reproducible de Qucs-S que arranque en un navegador y
permita comprobar la interfaz gráfica original.

------------------------------------------------------------------------

## 22. Decisiones arquitectónicas iniciales (ADR)

### ADR-001 --- Mantener Qucs-S como upstream

**Estado:** Propuesto.

**Decisión:** Qucs-S se mantiene como proyecto upstream. Qucs-S Web
incorpora únicamente adaptaciones necesarias para WebAssembly y el
entorno de navegador.

**Motivo:** evitar mantener un editor alternativo y reducir el coste de
incorporación de actualizaciones.

### ADR-002 --- Qt WebAssembly como tecnología de interfaz

**Estado:** Propuesto, pendiente de PoC.

**Decisión:** utilizar Qt for WebAssembly y Emscripten para compilar la
aplicación original.

**Motivo:** maximizar la reutilización del código y la interfaz Qt.

**Condición:** demostrar que la versión real de Qucs-S puede compilar y
funcionar con cambios razonables.

### ADR-003 --- Simulación desacoplada

**Estado:** Propuesto.

**Decisión:** separar la interfaz de la ejecución de motores externos
mediante una capa de adaptación.

**Motivo:** el navegador no puede ejecutar procesos arbitrarios como un
escritorio convencional y la infraestructura remota requiere un contrato
de ejecución independiente.

### ADR-004 --- Backend remoto como modalidad principal de escala

**Estado:** Propuesto.

**Decisión:** utilizar workers de simulación remota como modalidad
principal en despliegues multiusuario.

**Motivo:** control centralizado de recursos, aislamiento, cuotas y
escalabilidad horizontal.

### ADR-005 --- ngspice-WASM como subproyecto independiente

**Estado:** Propuesto.

**Decisión:** mantener la adaptación de ngspice a WebAssembly en un
repositorio separado y reutilizable.

**Motivo:** permitir su uso en otras aplicaciones y desacoplar su ciclo
de desarrollo del de Qucs-S Web.

### ADR-006 --- No desarrollar una UI alternativa

**Estado:** Aceptado como principio de proyecto.

**Decisión:** no crear un editor web nuevo como sustituto del editor de
Qucs-S.

**Motivo:** la finalidad es adaptar y reutilizar el producto original,
no replicarlo.

------------------------------------------------------------------------

## 23. Métricas de éxito

### Métricas funcionales

-   La aplicación arranca en navegadores objetivo.
-   Se conserva el editor esquemático original.
-   Los proyectos se pueden abrir y guardar.
-   Los casos de simulación de referencia producen resultados válidos.
-   Los resultados pueden visualizarse en Qucs-S Web.
-   Las limitaciones están documentadas.

### Métricas de mantenimiento

-   Builds reproducibles.
-   Parches propios identificados.
-   Actualización upstream documentada.
-   Pruebas automatizadas.
-   Dependencias fijadas.
-   Releases trazables.

### Métricas de escalabilidad

-   Frontend distribuido como contenido estático.
-   Workers independientes.
-   Límites de recursos por trabajo.
-   Aislamiento entre usuarios.
-   Capacidad de aumentar workers sin reconstruir el frontend.
-   Ausencia de sesiones de escritorio remoto por usuario.

------------------------------------------------------------------------

## 24. Documentación que debe existir en el repositorio

Además de este documento maestro:

  Documento                 Contenido
  ------------------------- ----------------------------------------------
  `README.md`               Presentación, objetivos y estado
  `PROJECT.md`              Documento maestro de alcance y planificación
  `TECHNICAL_DESIGN.md`     Diseño técnico detallado
  `UPSTREAM_AUDIT.md`       Auditoría del código Qucs-S
  `FEASIBILITY_REPORT.md`   Resultados de la prueba de viabilidad
  `BUILDING.md`             Compilación local y CI
  `COMPATIBILITY.md`        Matriz de funcionalidades
  `UPSTREAM_SYNC.md`        Actualización del código upstream
  `SIMULATION_API.md`       Contrato de simulación
  `SECURITY.md`             Modelo de amenazas y controles
  `CONTRIBUTING.md`         Contribución y estilo
  `CHANGELOG.md`            Historial de versiones
  `ADR/`                    Decisiones arquitectónicas

------------------------------------------------------------------------

## 25. Referencias técnicas iniciales

Las referencias deben revisarse de nuevo al iniciar el desarrollo y
fijarse a versiones concretas.

### Qucs-S

-   Repositorio: https://github.com/ra3xdh/qucs_s
-   Revisar README, documentación, código fuente, CMake y licencia del
    commit utilizado.

### Qt WebAssembly

-   Documentación oficial: https://doc.qt.io/qt-6/wasm.html
-   Revisar compatibilidad de módulos, toolchain y limitaciones del
    navegador.

### Emscripten

-   Documentación: https://emscripten.org/docs/
-   Revisar filesystem, Web Workers, pthreads, memoria y opciones de
    compilación.

### ngspice

-   Repositorio: https://github.com/ngspice/ngspice
-   Documentación: https://ngspice.sourceforge.io/docs.html

### ngspice-WASM existente

-   https://github.com/wokwi/ngspice-wasm
-   Auditar el estado y la API de cualquier otra implementación antes de
    incorporarla como dependencia.

------------------------------------------------------------------------

## 26. Conclusión y dirección de desarrollo

Qucs-S Web debe desarrollarse como una adaptación web del proyecto
original, no como un simulador nuevo.

La solución se apoyará en:

-   Qucs-S como upstream y fuente de la interfaz.
-   Qt WebAssembly y Emscripten como tecnología de ejecución en
    navegador.
-   Un sistema de archivos adaptado al navegador.
-   Un adaptador de simulación que desacople GUI y motores.
-   ngspice remoto como opción principal para despliegues escalables.
-   ngspice-WASM como subproducto open source independiente y opcional.
-   Un backend de workers aislados para ejecución multiusuario.

El orden de desarrollo es determinante: primero debe demostrarse la
viabilidad de compilar y ejecutar Qucs-S en el navegador. Después se
abordarán el almacenamiento, la simulación y la escalabilidad.

**La primera entrega no será un simulador completo, sino una prueba
reproducible de que la interfaz original de Qucs-S puede ejecutarse en
WebAssembly.** Esa prueba determinará el alcance real y permitirá tomar
decisiones basadas en evidencias técnicas.
