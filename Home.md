# AsyncMachine - The Definitive Guide

# WORK IN PROGRESS...

* [Introduction](#introduction)
* [Basic topics](#basic-topics)
  * [States](#states)
    * [Everything is a state](#everything-is-a-state)
    * [State definition](#state-definition)
      * [What to consider "a state"](#what-to-consider--a-state-)
      * [Asynchronous state](#asynchronous-state)
      * [Exception as a state](#exception-as-a-state)
      * [Mutating the state](#mutating-the-state)
        * [Add](#add)
        * [Set](#set)
        * [Drop](#drop)
    * [Machine definition](#machine-definition)
    * [State clock](#state-clock)
    * [Checking and waiting on a state](#checking-and-waiting-on-a-state)
    * [Finite State Machine vs Multi State Machine](#finite-state-machine-vs-multi-state-machine)
    * [Auto states](#auto-states)
    * [Multi states](#multi-states)
    * [Actions as states](#actions-as-states)
  * [Transitions](#transitions)
    * [Transition handlers](#transition-handlers)
    * [Self transition handler](#self-transition-handler)
      * [Definition](#definition)
      * [Params passing](#params-passing)
    * [Transition steps](#transition-steps)
      * [Calculating target states](#calculating-target-states)
      * [Negotiation handlers](#negotiation-handlers)
      * [Final handlers](#final-handlers)
    * [Execution order](#execution-order)
    * [Abort functions](#abort-functions)
    * [Exception during transitions](#exception-during-transitions)
  * [State relations](#state-relations)
    * [`add` relation](#-add--relation)
    * [`drop` relation](#-drop--relation)
    * [`require` relation](#-require--relation)
    * [`after` relation](#-after--relation)
* [Advanced topics](#advanced-topics)
  * [The target object](#the-target-object)
  * [Piping - connecting machines together](#piping---connecting-machines-together)
  * [Delayed mutations](#delayed-mutations)
    * [Delayed `add` mutation](#delayed--add--mutation)
    * [Delayed `set` mutation](#delayed--set--mutation)
    * [Delayed `drop` mutation](#delayed--drop--mutation)
    * [Relations resolution process](#relations-resolution-process)
  * [Queues](#queues)
    * [Machine locks](#machine-locks)
    * [Queue locks](#queue-locks)
    * [Queue-based race conditions](#queue-based-race-conditions)
  * [Logging](#logging)
  * [Consumer API overview](#consumer-api-overview)
    * [Promises, callbacks and emitters](#promises--callbacks-and-emitters)
    * [OOP and functional APIs](#oop-and-functional-apis)
    * [TypeScript types generator](#typescript-types-generator)
* [Inspector](#inspector)
* [Terminology](#terminology)
* [Further reading](#further-reading)

## Introduction

**AsyncMachine** is a modern state manager with intelligence built it.

It's a loose combination of several different concepts, while still being a pretty minimalistic library. It was born slowly over the years of writing complex JavaScript apps and other asynchronous systems. Most of all, it's a state machine, thus the label _Hybrid State Machine_.

The project borrows from the following concepts (warning - buzzwords ahead):

* Actor Model
* Declarative Dependency Graph
* Non-Deterministic State Machine
* Async Control Flow
* Declarative Scheduler
* State Manager
* Event Stream Processor
* Aspect Oriented Programming

## Basic topics

AsyncMachine is best to be described by simply listing its features. Most of them will probably sound familiar. Those are:

* states
* relations
* transitions
* piping
* queues
* logging

This guide includes many examples to make understanding of those concepts as easy as possible. They contain visual representation where applicable and each of them can be edited and inspected live on Stackblitz. Every method is linked to the [API docs]() and method signatures are provided using [TypeScript definitions](). Almost all of the examples makes use of the [machine factory](), which imports have been skipped for readability purposes. Assume that every example starts with:

```typescript
import { machine } from "asyncmachine";
```

### States

#### Everything is a state

The basic idea of AsyncMachine is very simple - **everything is a state**. **State** represents certain abstraction in time. Classic example of a problem which can be easily solved using states is an elevator - it can be on each of the floors, it may be going down or up, it may have pushed buttons and it may also be stopped. Some of those states can happen simultaneously, others are mutually exclusive.

#### State definition

State definition is it's name and a JSON-like structure describing it's properties and relations (more about those later). Here's TypeScript interface:

```typescript
interface IState {
  add?: string[];
  drop?: string[];
  require?: string[];
  auto?: boolean;
  multi?: boolean;
  after?: string[];
}
```

##### What to consider "a state"

`// TODO`

* Not all data is a state
* meaningful states

##### Asynchronous state

Considering that everything is a state, representing asynchrony can be achieved by creating two separate states - **in progress** and **done**. For example, when downloading a file, it would be `Downloading` and `Downloaded`. Having every meaningful action and event encapsulated as a state allows us to precisely react on input events. In case of the previous example, we could've had another states called `ButtonPressed`, which triggers the download, but makes a different decision in case the state `Downloading` is currently active. Same goes for `Downloaded` which can behave differently if there has been another `Downloading` state since the download process began.

##### Exception as a state

`TODO`

##### Mutating the state

In AsyncMachine, **every state mutation is synchronous** and executed by a transition (but let's not worry about transitions just yet). This takes advantage of the event loop, which also is always synchronous during a single tick. Here are the most basic methods to alter the state of a machine:

###### Add

```typescript
add(states: string[] | string, ...params: any[]): boolean | null
```

`add` is the most popular method, as it preserves the currently set states.

###### Set

```typescript
set(states: string[] | string, ...params: any[]): boolean | null
```

`set` removes all currently active states and activates only the passed ones - could also be called `force`.

###### Drop

```typescript
drop(states: string[] | string, ...params: any[]): boolean | null
```

`drop` removes only specified states.

Additionally, **mutations can't be nested** - one can happen only after the first one finishes. The trick is a **tri-state logic** - after you try to mutate the state of a machine, you can get the following returns:

* `true` - successful
* `false` - rejected
* `null` - queued

You can check prior to mutating if the machine is busy executing another transition by using the `duringTransition()` method.

#### Machine definition

The simplest way to define a state machine is to provide an object with state names assigned to a state definitions and use the `machine` factory, like so:

```typescript
const state = {
  Wet: { require: ["Water"] },
  Dry: { drop: ["Wet"] },
  Water: { add: ["Wet"], drop: ["Dry"] }
};
const example = machine(state);
```

* TODO naming conventions

#### State clock

**Every state has a clock**, which increments every time state changes from being in-active to active. The purpose of the state clock is to distinguish different instances of the same state. Like in the example above about a button and a download process, the `Downloaded` state can check if the he has been originated by the current `Downloading` state. This prevents a common race condition in JavaScript called **double callback execution**.

The API for the clock is as trivial - `clock(state: string): number`. In most cases the calls to the clock are done by higher order functions, but being aware of the concept is crucial to understanding of how AsyncMachine works.

#### Checking and waiting on a state

Synchronous state checks are performed by the `is()` method, while asynchronous ones (that means waiting) with:

* `when(states: string[]): Promise<void>`
* `whenNot(states: string[]): Promise<void>`.

`is()` method serves both asserting a state and getting the current one. Consider the following example:

```typescript
const example = machine(["A", "B", "C"]);
example.add("A");
example.is(); // -> ['A']
example.is("A"); // -> true
example.is("B"); // -> false
example.is("A", example.clock("A")); // -> true
```

First three calls are pretty straightforward, while the last one can be harder to understand. What it does is it asserts that the given state is currently in that specific tick (of it's clock). Usually you'd store the clock beforehand and check it later in the execution (eg in a callback).

#### Finite State Machine vs Multi State Machine

Pretty much everyone is more-or-less familiar with the idea of a Finite State Machine (FSM), either from college, books or the internet. It's one of the most basic and powerful tools in Computer Science. AsyncMachine isn't one of those. It can have many simultaneously active state and during a mutation triggers more than one transition (handler in this case). That makes it fall into the category of non-deterministic state machines and comparisons to FSM will not make it easier to understand the presented concepts.

#### Auto states

Auto states are one of the most powerful concepts of AsyncMachine. Those are simply the **states which after every mutation will try to activate themselves**, considering their dependencies are met. In a more technical description - after every transition, there can be another transition consisting of auto states only. If at least one of them gets accepted - the machine mutates again. Mentioned transition is prepended to the queue, that means it happens immediately after each mutation instead of being queued like manual mutations.

#### Multi states

Multi state describe a state which can be set many times. It always trigger "enter" and "state" [transition handlers](), plus the [clock]() is always incremented. It's useful for describing many instances of the same event (eg a network input) without having to define more than one transition handler. Additionally, the incremented clock allows you to manually synchronize callback results.

#### Actions as states

A state usually describes something more "persistent" then an action, eg `Click` is an action while `Downloaded` is a real state. Those are of course very common and still can be represented in AsyncMachine. All that's needed is a self `drop` at the end of the [state transition handler](). Code example:

```typescript
const example = machine(["Click"]);
example.Click_state = function() {
  this.drop("Click");
};
```

In this way the state of a machine stays integral and you can reference the action using [state relations]().

### Transitions

A transition is a [mutation]() of machine's active states to a different subset of possible states. Eg machine with states `['A', 'B', 'C']` can have state mutated from `['A']` to `['A', 'B']`. Each transition has several steps and (optionally) calls several [handlers](). Exception to this rule is the [self transition handler]() and the [multi states](), which trigger a [self transition handlers]() for a **mutation request to an already active state**.

#### Transition handlers

Each state can define five [state handlers]() and many [transitional handlers]() used when transitioning **to** or **from** other states.

Here's a list of handlers during a transition between `['A'] -> ['B']`, in the order of execution:

* `A_exit` - [negotiation phase handler]()
* `A_B` - [negotiation phase handler]()
* `A_any` - [negotiation phase handler]()
* `any_B` - [negotiation phase handler]()
* `B_enter` - [negotiation phase handler]()
* `A_end` - [final state handler]()
* `B_state` - [final state handler]()

#### Self transition handler

In case of a transition between `['A'] -> ['A']` the called handlers would look like this:

* `A_self`
* `A_state` (only for [multi states]())

##### Definition

Transition handlers can be defined in two ways:

* As an object method - on the machine itself, or on the [target object]()
* As an event listener

Example of both declarations for a `A_enter` [negotiation phase transition handler]():

```typescript
const example = machine(["A", "B"]);
// method handler
example.A_enter = function() {};
// listener handler
example.on("A_enter", function() {});
```

##### Params passing

When you pass params to a [mutation method]() you can also provide additional parameters, besides the names of the [requested states](). Those parameters will be passed only to the [requested states]() and not to all the [target states](). Code example:

```typescript
const example = machine({
  A: { add: ["B"] },
  B: {}
});
// method handler
example.A_state = function(param) {
  console.log("A", param);
};
example.A_state = function(param) {
  console.log("B", param);
};
example.add("A", "param");
// prints:
// "A", "param"
// "B", undefined
```

#### Transition steps

There's four steps to a transition:

1.  Lock checks - this includes the [queue lock]() and the [machine lock](). See the [queues section]() for more info.
1.  [Calculating the target states]() Active states of the machine after the transition is over.
1.  [Negotiation handlers]() Handlers for each of the states which are about to be activated or de-activated. Every of which can say **NO** to abort the transition.
1.  [Final handlers]() Handlers for each of the target states which do actual work (allocate / dispose resources, call APIs, etc).

##### Calculating target states

[Requested states]() combined with [active states]() and the [relations]() between them result in [target states]() of a transition. This phase is **abortable** - if not all of the [requested states]() gets accepted, the **transition is aborted**. The only exception to this rule are [auto states](), which can be accepted separately.

`// TODO examples`

##### Negotiation handlers

* handlers
* pipes
* listener handlers can still cancel transitions by returning `false`

`// TODO examples`

##### Final handlers

* handlers
* pipes

`// TODO examples`

#### Execution order

* `A_exit`
* `A_B`
* `A_any`
* `any_B`
* `B_enter`
* `A_end`
* `B_state`

#### Abort functions

`// TODO examples`

#### Exception during transitions

Exception during transition

During negotiation

1.  Simply aborts the whole transition
2.  Exception state is called and the machine's state is still integral.

During state calls

1.  Aborts the call chain and removed the non-called states from the active list.
2.  Exception state is called and can handle the non-integral state by it own.

`// TODO examples`

### State relations

There's several types of possible relations between states. Their meaning is very simple, but the mechanism behind resolving final states of a mutation is quite complex. Let's look again at the [state definition]():

```typescript
interface IState {
  // relations
  add?: string[];
  drop?: string[];
  require?: string[];
  after?: string[];

  // properties
  auto?: boolean;
  multi?: boolean;
}
```

#### `add` relation

The `add` relation tries to activate the listed states along with itself. Their activation is optional, meaning if any of those won't get accepted, the transition will still go through.

```typescript
const example = machine({
  A: { add: ["B"] },
  B: {}
});
example.add(["A"]); // -> true
example.is(); // -> ['A', 'B']
```

#### `drop` relation

The `drop` relation prevents from activating or de-activates the listed states. If some of the [requested states]() `drop` other [requested states]() or some of the [active states]() `drop` some of the [requested states](), the [transition]() will be [rejected]().

Example of an [accepted transition]() involving a `drop` relation:

```typescript
const example = machine({
  A: {},
  B: { drop: ["A"] }
});
example.add(["A"]); // -> true
example.add(["B"]); // -> true
example.is(); // -> ['B']
```

Example of a [rejected transition]() involving a `drop` relation - some of the [requested states]() `drop` other [requested states]().

```typescript
const example = machine({
  A: {},
  B: { drop: ["A"] }
});
example.add(["A", "B"]); // -> false
example.is(); // -> []
```

Example of a [rejected transition]() involving a `drop` relation - some of the [active states]() `drop` some of the [requested states]().

```typescript
const example = machine({
  A: {},
  B: { drop: ["A"] }
});
example.add("B"); // -> true
example.add("A"); // -> false
example.is(); // -> ['B']
```

#### `require` relation

The `require` relation describes the states required for this one to be activated.

Example of an [accepted transition]() involving a `require` relation:

```typescript
const example = machine({
  A: {},
  B: { require: ["A"] }
});
example.add(["A"]); // -> true
example.add(["B"]); // -> true
example.is(); // -> ['A', 'B']
```

Example of a [rejected transition]() involving a `require` relation:

```typescript
const example = machine({
  A: {},
  B: { require: ["B"] }
});
example.add(["B"]); // -> false
example.is(); // -> []
```

#### `after` relation

The `after` relation decides about the order of the [transition handlers](). Handlers from the defined state will be executed **after** the handlers from the listed states.

```typescript
const example = machine({
  A: { after: ["B"] },
  B: {}
});
example.A_state = function() {
  console.log("A");
};
example.B_state = function() {
  console.log("B");
};
example.add(["A", "B"]); // prints 'B', then 'A'
```

## Advanced topics

### The target object

### Pipes - connections between machines

### Delayed mutations

#### Delayed `add` mutation

```typescript
addByListener(...
addByCallback(...
addNext(...
```

#### Delayed `set` mutation

#### Delayed `drop` mutation

#### Relations resolution process

* double drop
* cross blocking
* implied and blocked by a dropped one

* state piping between machines

### Queues

* nested transitions queuing

#### Machine locks

#### Queue locks

#### Queue-based race conditions

### Logging

* expressive logging system

### Consumer API overview

#### Promises, callbacks and emitters

#### OOP and functional APIs

#### TypeScript types generator

## Inspector

* [inspector / debugger available](https://github.com/TobiaszCudnik/asyncmachine-inspector)

## Terminology

* State
* Active state
* In-active state
* Requested states
* Target states
* Mutation
* Transition
* Accepted transition
* Rejected transition
* Negotiation Handlers
* Final Handlers
* Explicit states

## Further reading
