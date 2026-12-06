export function criarTabelasCarrinho(db) {

    db.exec(`
        CREATE TABLE IF NOT EXISTS carrinhos (

            id INTEGER PRIMARY KEY AUTOINCREMENT,

            usuarioId INTEGER NOT NULL UNIQUE,

            FOREIGN KEY (usuarioId)
                REFERENCES usuarios(id)
        );


        CREATE TABLE IF NOT EXISTS itens_carrinho (

            id INTEGER PRIMARY KEY AUTOINCREMENT,

            carrinhoId INTEGER NOT NULL,

            variacaoId INTEGER NOT NULL,

            quantidade INTEGER NOT NULL
                CHECK (
                    typeof(quantidade) = 'integer'
                    AND quantidade > 0
                ),

            UNIQUE (carrinhoId, variacaoId),

            FOREIGN KEY (carrinhoId)
                REFERENCES carrinhos(id)
                ON DELETE CASCADE,

            FOREIGN KEY (variacaoId)
                REFERENCES variacoes(id)
        );
    `);
}