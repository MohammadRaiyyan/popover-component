import Popover from ".";

export default function PopoverDemo() {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        width: "100vw",
      }}
    >
      <Popover placement="bottom-start">
        <Popover.Trigger>
          <button>Toggle Popover</button>
        </Popover.Trigger>
        <Popover.Content>
          <p>This is the popover content.</p>
          <Popover.Close>
            <button>Close Popover</button>
          </Popover.Close>
        </Popover.Content>
      </Popover>
      <Popover placement="bottom-start">
        <Popover.Trigger>
          <button>Toggle Popover</button>
        </Popover.Trigger>
        <Popover.Content>
          <p>This is the popover content.</p>
          <Popover.Close>
            <button>Close Popover</button>
          </Popover.Close>
          <Popover placement="bottom-start">
            <Popover.Trigger>
              <button>Toggle Popover</button>
            </Popover.Trigger>
            <Popover.Content>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  const name = formData.get("name");
                  alert(`Form submitted with name: ${name}`);
                }}
              >
                <label>
                  Name:
                  <input type="text" name="name" required />
                </label>
                <button type="submit">Submit</button>
              </form>
              <Popover.Close>
                <button>Close Popover</button>
              </Popover.Close>
            </Popover.Content>
          </Popover>
        </Popover.Content>
      </Popover>
    </div>
  );
}
