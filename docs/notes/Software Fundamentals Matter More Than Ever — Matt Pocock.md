Source: https://www.youtube.com/watch?v=v4F1gFy-hqg

## Software Entropy
An idea that software is always going to steer towards disaster if it's not managed properly.

AI in a good codebase does really well. An opposite to a codebase with bad practices and architecture.

## 6 AI failure modes
1. The AI didn't do what I want -> Reach a shared design concept
	1. no-one knows exactly what they want
	2. `grill-me` skill. To help to share the design idea that you have, with your coding agent until you reach a shared understanding. Better than plan mode.
	3. `write-prd` skill
2. The AI is way too verbose -> Create a shared language with the AI
3. Code doesn't work ->
	1. Use feedback loops
		1. Static types
		2. Browser access
		3. Automated tests
4. Doing way too much
	1. Use TDD (Test Driven Development), because it forces the agent to take small steps
		1. issue is, that testing is really hard
	2. Good codebases are easy to test!
		1. The best modules are deep. They allow a lot of functionality to be accessed through a simple interface ~ John Ousterhout
		2. Deep modules:
			1. Lots of functionality
			2. Simple interface
			3. Hides complexity
		3. Shallow modules:
			   - Not much functionality
			   - Complex interface
			   - Surfaces complexity 
5. AI doesn't understand my code.
	1. Create deep modules with a carefully designed and use to use interfaces. You can probably leave a lot of the hidden implementation to AI. 
	2. `/improve-codebase-architecture` skill to do that

*(Slide not included)*
This is a testable interface because the boundaries of the modules are well defined and the interfaces are obvious and easy to use.
This codebase structure rewards TDD.

6. My brain hurts -> Design the interface, delegate the implementation
	1. Another thing that is being solved with deeper modules. Treat them as grey boxes. Design the interface but don't worry about the implementation too much.
