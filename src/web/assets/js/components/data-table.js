export const DataTable = {
  props: {
    columns: { type: Array, required: true },
    rows: { type: Array, required: true },
    emptyText: { type: String, default: "暂无数据" },
  },
  emits: ["row-click"],
  template: `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th v-for="column in columns" :key="column.key">{{ column.label }}</th></tr>
        </thead>
        <tbody>
          <tr v-if="rows.length === 0">
            <td :colspan="columns.length" class="empty-cell">{{ emptyText }}</td>
          </tr>
          <tr
            v-for="(row, index) in rows"
            :key="row.id || row.code || index"
            @click="$emit('row-click', row)"
          >
            <td v-for="column in columns" :key="column.key">
              <slot :name="column.key" :row="row">{{ row[column.key] }}</slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
};
